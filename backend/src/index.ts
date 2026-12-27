import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import { PoolClient } from 'pg';
import { criarToken, Erro, eu, hashSenha, igual } from './auth';
import { registrar, sha256, tx } from './db';
import { consultar, gerar, registrarMidia, REGRAS } from './gerador';
import { buscar, indexar } from './cascata';
import { abrir, comprimir, probIA } from './imagem';
import { lerC2PA, reassinarC2PA } from './identificadores';

const SENSIVEL = /\b(eleic\w*|voto|urna|vacina\w*|saude|surto|pix|investi\w*|urgente|golpe)\b/;
const norm = (t: string) => t.toLowerCase().normalize('NFKD').replace(/[^\x00-\x7f]/g, '');

const app = express();
app.use(cors({ origin: process.env.FRONT_URL }));
app.use(express.json({ limit: '12mb' }));

app.post('/cadastro', async (req, res) => {
  const nome = String(req.body.nome ?? ''), senha = String(req.body.senha ?? '');
  if (!/^[a-z0-9_]{2,15}$/.test(nome) || senha.length < 8)
    throw new Erro('Nome: 2 a 15 letras minúsculas, números ou _. Senha: mínimo 8.');
  const id = await tx(async (db) => (await db.query(
    'insert into usuarios(nome,senha) values($1,$2) on conflict do nothing returning id', [nome, hashSenha(senha)])).rows[0]?.id);
  if (!id) throw new Erro('Esse nome já existe.');
  res.json(criarToken(id));
});

app.post('/login', async (req, res) => {
  const u = await tx(async (db) => (await db.query('select id,senha from usuarios where nome=$1', [String(req.body.nome)])).rows[0]);
  if (!u || !igual(u.senha, hashSenha(String(req.body.senha), u.senha.split('$')[0])))
    throw new Erro('Nome ou senha incorretos.', 401);
  res.json(criarToken(u.id));
});

app.get('/feed', async (req, res) => {
  res.json(await tx(async (db) => {
    const u = await eu(db, req.headers.authorization);
    const reacao = (tipo: string) => `array(select x.nome from reacoes r join usuarios x on x.id=r.usuario where r.post=p.id and tipo='${tipo}')`;
    const posts = await db.query(`select p.*, a.nome as u, ${reacao('like')} as likes, ${reacao('rep')} as reps
      from posts p join usuarios a on a.id=p.autor where not retido or autor=$1 or $2 order by p.id desc limit 50`, [u.id, u.moderador]);
    const usuarios = await db.query(`select nome, exists(select 1 from seguindo where seguidor=$1 and seguido=usuarios.id) as sigo
      from usuarios order by nome limit 100`, [u.id]);
    return { eu: u, posts: posts.rows, usuarios: usuarios.rows };
  }));
});

app.post('/gerador/gerar', async (req, res) => {
  const texto = String(req.body.texto ?? '').trim();
  const { u, recusado } = await tx(async (db) => {
    const u = await eu(db, req.headers.authorization);
    const recusado = !texto || REGRAS.test(norm(texto));
    if (recusado) await registrar(db, 'prompt_recusado');
    return { u, recusado };
  });
  if (recusado) throw new Erro('Pedido vazio ou recusado pelas regras de geração.');
  const midia = await gerar(texto).catch((e) => {
    console.error(e);
    throw new Erro('Gerador indisponível ou cota diária esgotada.', 503);
  });
  await tx(async (db) => registrar(db, 'geracao', { midia: await registrarMidia(db, midia, u.id) }));
  res.json({ img: `data:image/jpeg;base64,${midia.imagem.toString('base64')}` });
});

/** Devolve se é IA e, quando for o caso, o motivo da recusa. */
async function analisar(db: PoolClient, bruto: Buffer): Promise<{ ia: boolean; motivo?: string; revisar?: boolean; codigo?: string }> {
  if (await buscar(db, 'bloqueada', bruto)) return { ia: false, motivo: 'Esta imagem foi bloqueada após revisão.' };
  const { origem, codigo } = await consultar(db, bruto);
  if (origem === 'credenciado') return { ia: true, codigo };
  if (origem === 'parcial') return { ia: true, revisar: true, codigo }; // etapa 5: revisão humana
  // C2PA válido de outro gerador não é credencial do framework, mas a declaração de IA vai para revisão
  const externo = await lerC2PA(bruto);
  if (externo.estado === 'valido' && externo.declaraIA) return { ia: true, revisar: true };
  if ((await probIA(bruto)) >= Number(process.env.LIMIAR ?? 0.5))
    return { ia: true, motivo: 'Imagem classificada como artificial e sem credenciais de origem.' };
  return { ia: false };
}

app.post('/posts', async (req, res) => {
  const texto = String(req.body.texto ?? '').trim();
  const url = req.body.img ? String(req.body.img) : null;
  const recusa = await tx(async (db) => {
    const u = await eu(db, req.headers.authorization);
    if (texto.length > 280 || (!texto && !url)) throw new Erro('Escreva até 280 caracteres ou anexe uma imagem.');
    let ia = false, revisar = false, guardar: string | null = null, procedencia: string | null = null;
    if (url) {
      const bruto = abrir(url); // verifica antes de comprimir
      const analise = await analisar(db, bruto);
      if (analise.motivo) {
        await registrar(db, 'imagem_recusada', { motivo: analise.motivo });
        return analise.motivo;
      }
      ia = analise.ia;
      revisar = Boolean(analise.revisar);
      const original = await lerC2PA(bruto);
      procedencia = original.estado === 'ausente' ? 'Sem Content Credentials'
        : `Content Credentials ${original.estado === 'valido' ? 'válidas' : 'inválidas'}${original.emissor ? ` (${original.emissor}, emissor ${original.confiavel ? 'confiável' : 'não reconhecido'})` : ''}`;
      // manifesto removido do arquivo: recupera do repositório pelo código do TrustMark
      if (original.estado === 'ausente' && analise.codigo) {
        const r = await db.query('select 1 from gerador.midias where trustmark=$1 and manifesto_c2pa is not null', [analise.codigo]);
        if (r.rowCount) procedencia = 'Content Credentials recuperadas pelo TrustMark';
      }
      guardar = await comprimir(bruto);
      // só mantém a cadeia quando o manifesto de origem confere
      if (original.estado === 'valido') {
        const assinada = await reassinarC2PA(abrir(guardar), bruto, url.slice(5, url.indexOf(';')));
        guardar = `data:image/jpeg;base64,${assinada.toString('base64')}`;
      }
    }
    const risco = ia && SENSIVEL.test(norm(texto)) ? 'alto' : ia ? 'moderado' : 'baixo';
    const alto = revisar || risco === 'alto';
    await db.query('insert into posts(autor,texto,img,ia,risco,retido,denunciado,resposta_a,procedencia) values($1,$2,$3,$4,$5,$6,$7,$8,$9)',
      [u.id, texto, guardar, ia, risco, alto, alto, req.body.resposta_a ?? null, procedencia]);
    await registrar(db, 'circulacao', { ia, risco });
  });
  if (recusa) throw new Erro(recusa);
  res.json({ ok: true });
});

app.post('/posts/:id/:acao', async (req, res) => {
  const id = Number(req.params.id), acao = req.params.acao;
  await tx(async (db) => {
    const u = await eu(db, req.headers.authorization);
    const p = (await db.query('select * from posts where id=$1', [id])).rows[0];
    if (!p) throw new Erro('Post não encontrado.', 404);
    if (acao === 'like' || acao === 'rep') {
      const chave = [id, u.id, acao];
      const { rowCount } = await db.query('delete from reacoes where post=$1 and usuario=$2 and tipo=$3', chave);
      if (!rowCount) await db.query('insert into reacoes values($1,$2,$3)', chave);
    } else if (acao === 'denunciar') { // também serve para contestar
      await db.query('update posts set denunciado=true where id=$1', [id]);
      await registrar(db, 'denuncia');
    } else if (acao === 'apagar' && p.autor === u.id && !p.denunciado) {
      await db.query('delete from posts where id=$1', [id]);
    } else if (acao === 'manter' && u.moderador) {
      await db.query('update posts set denunciado=false, retido=false where id=$1', [id]);
      await registrar(db, 'revisao', { decisao: 'manter' });
    } else if (acao === 'remover' && u.moderador) {
      if (p.img) {
        const bruto = abrir(p.img);
        await indexar(db, 'bloqueada', sha256(bruto), bruto);
        await db.query('insert into cofre(sha256,arquivo) values($1,$2) on conflict do nothing', [sha256(bruto), p.img]);
      }
      await db.query('delete from posts where id=$1', [id]);
      await registrar(db, 'revisao', { decisao: 'remover' });
    } else throw new Erro('Ação não permitida (posts em revisão não podem ser apagados).', 403);
  });
  res.json({ ok: true });
});

app.post('/seguir/:nome', async (req, res) => {
  await tx(async (db) => {
    const u = await eu(db, req.headers.authorization);
    const alvo = (await db.query('select id from usuarios where nome=$1', [req.params.nome])).rows[0];
    if (!alvo || alvo.id === u.id) return;
    const par = [u.id, alvo.id];
    const { rowCount } = await db.query('delete from seguindo where seguidor=$1 and seguido=$2', par);
    if (!rowCount) await db.query('insert into seguindo values($1,$2)', par);
  });
  res.json({ ok: true });
});

// Resolução de soft binding: devolve o manifesto de um código TrustMark, sem dados de autoria
app.get('/c2pa/manifestos/:codigo', async (req, res) => {
  const { rows } = await tx((db) => db.query('select manifesto_c2pa from gerador.midias where trustmark=$1', [req.params.codigo]));
  if (!rows[0]?.manifesto_c2pa) throw new Erro('Manifesto não encontrado.', 404);
  res.type('application/c2pa').send(rows[0].manifesto_c2pa);
});

app.get('/transparencia', async (_req, res) => {
  const { rows } = await tx((db) => db.query('select dados,elo from log order by n'));
  let anterior = '', integro = true;
  const eventos: Record<string, number> = {};
  for (const r of rows) {
    integro &&= sha256(anterior + r.dados) === r.elo;
    anterior = r.elo;
    const { tipo } = JSON.parse(r.dados);
    eventos[tipo] = (eventos[tipo] ?? 0) + 1;
  }
  res.json({ eventos, log_integro: integro });
});

app.use((e: any, _req: Request, res: Response, _next: NextFunction) => {
  const status = e.status ?? 500;
  if (status === 500) console.error(e);
  res.status(status).json({ detail: status === 500 ? 'Erro interno.' : e.message });
});

app.listen(Number(process.env.PORT ?? 8000), '0.0.0.0', () => console.log('API no ar'));
