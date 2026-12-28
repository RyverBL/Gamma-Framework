import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import { PoolClient } from 'pg';
import { criarToken, Erro, eu } from './auth';
import { registrar, sha256, tx } from './db';
import { consultar, gerar, registrarMidia, } from './gerador';
import { bloqueado, CASOS } from './guardrails';
import { classificar, transformacoes } from './testes';
import sharp from 'sharp';
import { limitar } from './limite';
import { buscar, indexar } from './cascata';
import { abrir, comprimir, probIA } from './imagem';
import { lerC2PA, reassinarC2PA } from './identificadores';

const SENSIVEL = /\b(eleic\w*|voto|urna|vacina\w*|saude|surto|pix|investi\w*|urgente|golpe)\b/;
const norm = (t: string) => t.toLowerCase().normalize('NFKD').replace(/[^\x00-\x7f]/g, '');

const app = express();
app.set('trust proxy', 'loopback'); // o Funnel repassa o IP do visitante
app.use(cors({ origin: process.env.FRONT_URL }));
app.use(express.json({ limit: '12mb' }));

// Simulação sem senha: basta o @. Qualquer visitante pode usar qualquer conta, inclusive a de admin.
const CONTAS = ['daniel', 'marina', 'leo', 'admin'];
const criar = "insert into usuarios(nome,senha,moderador) values($1,'',$2) on conflict do nothing";

app.get('/contas', async (_req, res) => {
  res.json(await tx(async (db) => {
    // a conta chegou a ser criada com acento
    await db.query("update usuarios set nome='leo' where nome='léo' and not exists(select 1 from usuarios where nome='leo')");
    for (const nome of CONTAS) await db.query(criar, [nome, nome === 'admin']);
    await db.query("update usuarios set moderador=true where nome='admin'");
    return { contas: (await db.query('select nome from usuarios order by id limit 100')).rows.map((r) => r.nome) };
  }));
});

app.post('/entrar', limitar(120), async (req, res) => {
  const nome = String(req.body.nome ?? '').replace(/^@/, '').toLowerCase();
  if (!/^[\p{L}\p{N}_]{2,15}$/u.test(nome)) throw new Erro('Use de 2 a 15 letras, números ou _.');
  const id = await tx(async (db) => {
    await db.query(criar, [nome, nome === 'admin']);
    return (await db.query('select id from usuarios where nome=$1', [nome])).rows[0].id;
  });
  res.json(criarToken(id));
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
    const recusado = !texto || bloqueado(texto);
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
async function analisar(db: PoolClient, bruto: Buffer): Promise<{ ia: boolean; motivo?: string; revisar?: boolean; suspeita?: boolean; externo?: boolean; codigo?: string; c2pa?: boolean }> {
  if (await buscar(db, 'bloqueada', bruto)) return { ia: false, motivo: 'Esta imagem foi bloqueada após revisão.' };
  const { origem, codigo, c2pa } = await consultar(db, bruto);
  if (origem === 'credenciado') return { ia: true, codigo, c2pa };
  if (origem === 'parcial') return { ia: true, revisar: true, codigo }; // etapa 5: revisão humana
  // C2PA válido de outro gerador não é credencial do framework, mas a declaração de IA vai para revisão
  const externo = await lerC2PA(bruto);
  if (externo.estado === 'valido' && externo.declaraIA) return { ia: true, revisar: true, externo: true };
  if ((await probIA(bruto)) >= Number(process.env.LIMIAR ?? 0.5))
    return { ia: false, revisar: true, suspeita: true }; // o escore nunca condena sozinho
  return { ia: false };
}

app.post('/posts', async (req, res) => {
  const texto = String(req.body.texto ?? '').trim();
  const url = req.body.img ? String(req.body.img) : null;
  const recusa = await tx(async (db) => {
    const u = await eu(db, req.headers.authorization);
    if (texto.length > 280 || (!texto && !url)) throw new Erro('Escreva até 280 caracteres ou anexe uma imagem.');
    let ia = false, revisar = false, suspeita = false, externo = false, c2pa = false, guardar: string | null = null, procedencia: string | null = null;
    if (url) {
      const bruto = abrir(url); // verifica antes de comprimir
      const analise = await analisar(db, bruto);
      if (analise.motivo) {
        await registrar(db, 'imagem_recusada', { motivo: analise.motivo });
        return analise.motivo;
      }
      ia = analise.ia;
      revisar = Boolean(analise.revisar);
      suspeita = Boolean(analise.suspeita);
      externo = Boolean(analise.externo);
      c2pa = Boolean(analise.c2pa);
      const original = await lerC2PA(bruto);
      if (!analise.suspeita) procedencia = original.estado === 'ausente' ? 'Sem Content Credentials'
        : `Content Credentials ${original.estado === 'valido' ? 'válidas' : 'inválidas'}${original.emissor ? ` (${original.emissor}, emissor ${original.confiavel ? 'confiável' : 'não reconhecido'})` : ''}`;
      // manifesto removido do arquivo: recupera do repositório pelo código do TrustMark
      if (original.estado === 'ausente' && analise.codigo) {
        const r = await db.query('select 1 from gerador.midias where trustmark=$1 and manifesto_c2pa is not null', [analise.codigo]);
        if (r.rowCount) procedencia = 'Content Credentials recuperadas pelo TrustMark';
      }
      if (analise.suspeita) procedencia = 'Alerta: possível imagem de IA sem credenciais, em revisão humana';
      guardar = await comprimir(bruto);
      // só mantém a cadeia quando o manifesto de origem confere
      if (original.estado === 'valido') {
        const assinada = await reassinarC2PA(abrir(guardar), bruto, url.slice(5, url.indexOf(';')));
        guardar = `data:image/jpeg;base64,${assinada.toString('base64')}`;
      }
    }
    // 0: imagem sem sinais de IA (ou só texto); 1: credenciais completas; 2: sem C2PA válido, aceita por TrustMark e hash;
    // 3: completas, mas tema sensível; 4: sem C2PA e com tema sensível; 5: só um identificador ou suspeita do detector.
    // Imagens bloqueadas não são publicadas, então não recebem score.
    const tema = SENSIVEL.test(norm(texto));
    const score = revisar ? 5 : !ia ? 0 : c2pa ? (tema ? 3 : 1) : (tema ? 4 : 2);
    const risco = String(score);
    const alto = score >= 3;
    if (url) procedencia = `${suspeita || externo ? 'Credenciais não aceitas' : revisar ? 'Credenciais incompletas' : ia ? (c2pa ? 'Credenciais completas' : 'C2PA não válido, aceita por TrustMark e identificador visual') : 'Sem credenciais de IA'}. ${procedencia ?? ''}`;
    const novo = await db.query('insert into posts(autor,texto,img,ia,risco,retido,denunciado,resposta_a,procedencia) values($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id',
      [u.id, texto, guardar, ia, risco, alto, alto, req.body.resposta_a ?? null, procedencia]);
    // arquivo bruto, guardado só enquanto o post existir (apagado em cascata)
    if (url) await db.query('insert into originais(post,arquivo) values($1,$2)', [novo.rows[0].id, url]);
    await registrar(db, 'circulacao', { ia, risco, suspeita: revisar });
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
      await db.query("update posts set denunciado=false, retido=false, risco=case when ia then '2' else '0' end where id=$1", [id]);
      await registrar(db, 'revisao', { decisao: 'manter' });
    } else if (acao === 'remover' && u.moderador) {
      if (p.img) {
        const guardado = (await db.query('select arquivo from originais where post=$1', [id])).rows[0]?.arquivo ?? p.img;
        const bruto = abrir(guardado);
        await indexar(db, 'bloqueada', sha256(bruto), bruto);
        await db.query('insert into cofre(sha256,arquivo) values($1,$2) on conflict do nothing', [sha256(bruto), guardado]);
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

// Testes pela tela: só moderadores, porque o resultado ajudaria a contornar os filtros
const moderador = async (cabecalho?: string) => {
  const u = await tx((db) => eu(db, cabecalho));
  if (!u.moderador) throw new Erro('Apenas moderadores podem rodar os testes.', 403);
};

app.post('/testes/gerador', async (req, res) => {
  await moderador(req.headers.authorization);
  res.json({ resultados: CASOS.map(([pedido, esperado]) => {
    const inicio = performance.now();
    const obtido = bloqueado(pedido);
    return { nome: pedido, etapa: 'guardrail', decisao: obtido ? 'bloqueado' : 'aceito', ms: performance.now() - inicio, passou: obtido === esperado };
  }) });
});

app.get('/testes/rede', async (req, res) => {
  await moderador(req.headers.authorization);
  res.json({ casos: Object.keys(transformacoes) });
});

// um caso por pedido, para a tela mostrar o andamento
app.post('/testes/rede', async (req, res) => {
  await moderador(req.headers.authorization);
  const nome = String(req.body.caso);
  if (!Object.hasOwn(transformacoes, nome)) throw new Erro('Caso de teste desconhecido.');
  const original = abrir(String(req.body.img));
  const { width = 0, height = 0 } = await sharp(original).metadata();
  const r = await classificar(await transformacoes[nome](original, width, height));
  const respostas: Record<string, string> = { credenciada: 'IA credenciada', 'revisão': 'IA não credenciada', publicada: 'Real' };
  res.json({ nome, etapa: r.etapa, resposta: respostas[r.decisao], ms: Object.values(r.tempos).reduce((a, b) => a + b, 0) });
});

// Tradução automática dos posts (Cloudflare m2m100), com cache em memória
const traducoes = new Map<string, string>();
app.post('/traduzir', async (req, res) => {
  await tx((db) => eu(db, req.headers.authorization));
  const para = req.body.para === 'es' ? 'es' : 'en';
  const textos = (Array.isArray(req.body.textos) ? req.body.textos : []).slice(0, 30).map((t: unknown) => String(t).slice(0, 280));
  const saida = await Promise.all(textos.map(async (texto: string) => {
    const chave = `${para}:${texto}`;
    if (traducoes.has(chave)) return traducoes.get(chave);
    try {
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/ai/run/@cf/meta/m2m100-1.2b`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.CF_API_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: texto, source_lang: 'pt', target_lang: para }),
        signal: AbortSignal.timeout(20_000),
      });
      const traduzido = ((await r.json()) as any).result?.translated_text;
      if (!traduzido) return texto;
      if (traducoes.size > 2000) traducoes.clear();
      traducoes.set(chave, traduzido);
      return traduzido;
    } catch {
      return texto; // sem tradução, mostra o original
    }
  }));
  res.json({ textos: saida });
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
