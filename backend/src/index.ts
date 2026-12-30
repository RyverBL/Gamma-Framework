import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import { criarToken, Erro, eu } from './auth';
import { registrar, sha256, tx } from './db';
import { framework } from './framework/api';
import { avaliar, revisar } from './framework/regras';
import { gerar, registrarMidia } from './gerador';
import { abrir } from './imagem';
import { bloqueado, CASOS } from './guardrails';
import { classificar, transformacoes } from './testes';
import sharp from 'sharp';
import { limitar } from './limite';

const norm = (t: string) => t.toLowerCase().normalize('NFKD').replace(/[^\x00-\x7f]/g, '');

const app = express();
app.set('trust proxy', 'loopback'); // o Funnel repassa o IP do visitante
app.use(cors({ origin: process.env.FRONT_URL }));
app.use(express.json({ limit: '12mb' }));

// Simulação sem senha. Contas e posts vivem no navegador; o banco só guarda o usuário usado para acessar a API.
const criar = "insert into usuarios(nome,senha,moderador) values($1,'',$2) on conflict do nothing";

app.post('/entrar', limitar(120), async (req, res) => {
  const nome = String(req.body.nome ?? '').replace(/^@/, '').toLowerCase();
  if (!/^[\p{L}\p{N}_]{2,15}$/u.test(nome)) throw new Erro('Use de 2 a 15 letras, números ou _.');
  const id = await tx(async (db) => {
    await db.query(criar, [nome, nome === 'admin']);
    return (await db.query('select id from usuarios where nome=$1', [nome])).rows[0].id;
  });
  res.json(criarToken(id));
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
  res.json({
    img: `data:image/jpeg;base64,${midia.imagem.toString('base64')}`,
    // identificadores (sem autoria), para a tela que mostra o banco da sessão
    ident: { id: sha256(midia.imagem), pdq: midia.hash, trustmark: midia.codigo, manifesto: midia.manifestoC2pa.length, modelo: 'flux-1-schnell' },
  });
});

/** Devolve se é IA e, quando for o caso, o motivo da recusa. */
// A rede Y simulada só pede a decisão: nenhum post é gravado
// cada rede tem sua própria lista de bloqueio na sessão: o compartilhamento virá com a interoperabilidade
const redeDe = (v: unknown) => (v === 'gammagram' ? 'gammagram' : 'y');
const sessaoDe = (rede: string, v: unknown) => `${rede}:${String(v ?? '').slice(0, 60)}`;

app.post('/simulador/publicar', async (req, res) => {
  const texto = String(req.body.texto ?? '').trim();
  const img = req.body.img ? String(req.body.img) : null;
  if (texto.length > 280 || (!texto && !img)) throw new Erro('Escreva até 280 caracteres ou anexe uma imagem.');
  res.json(await tx(async (db) => {
    await eu(db, req.headers.authorization);
    return avaliar(db, { rede: redeDe(req.body.rede), texto, img, sessao: sessaoDe(redeDe(req.body.rede), req.body.sessao) });
  }));
});

app.post('/simulador/moderar', async (req, res) => {
  const img = req.body.img ? String(req.body.img) : null;
  res.json(await tx(async (db) => {
    await eu(db, req.headers.authorization);
    return revisar(db, redeDe(req.body.rede), String(req.body.decisao), img, Boolean(req.body.ia), sessaoDe(redeDe(req.body.rede), req.body.sessao));
  }));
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
