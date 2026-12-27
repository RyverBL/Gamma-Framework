import { PoolClient } from 'pg';
import { sha256 } from './db';
import { buscar, indexar } from './cascata';
import { assinarC2PA, c2paIntegro, lerMarca, marcar, pdq } from './identificadores';

export const REGRAS = /\b(nude|naked|nsfw|porn\w*|sexual|nua?|pelad\w*|president\w*|senator|politician|celebrity|lula|bolsonaro|trump|fake (id|passport|document)|counterfeit|gore|beheading|corpse)\b/;

async function pedirImagem(prompt: string): Promise<Buffer> {
  const url = `https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/ai/run/@cf/black-forest-labs/flux-1-schnell`;
  const r = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.CF_API_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, steps: 4 }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!r.ok) throw new Error(`Cloudflare ${r.status}: ${await r.text()}`);
  const j: any = await r.json();
  return Buffer.from(j.result.image, 'base64');
}

/** Gera a imagem e aplica, nesta ordem, TrustMark, C2PA e PDQ. */
export async function gerar(prompt: string) {
  const { imagem, codigo } = await marcar(await pedirImagem(prompt));
  const assinada = await assinarC2PA(imagem, codigo);
  return { imagem: assinada.imagem, manifestoC2pa: assinada.manifesto, codigo, hash: await pdq(assinada.imagem) };
}

export async function registrarMidia(db: PoolClient, m: Awaited<ReturnType<typeof gerar>>, usuario: number) {
  const id = sha256(m.imagem);
  const manifesto = JSON.stringify({ sha256: id, modelo: 'flux-1-schnell', quando: Date.now() / 1000 });
  await db.query('insert into gerador.midias(id,pdq,trustmark,manifesto,manifesto_c2pa) values($1,$2,$3,$4,$5)', [id, m.hash, m.codigo, manifesto, m.manifestoC2pa]);
  await db.query('insert into gerador.autoria values($1,$2)', [id, usuario]);
  await indexar(db, 'gerada', id, m.imagem);
  return id;
}

/** Única porta que a rede social usa: somente leitura, sem autoria. */
export async function consultar(db: PoolClient, bruto: Buffer): Promise<{ origem: 'credenciado' | 'parcial' | 'nenhum'; codigo?: string }> {
  const id = sha256(bruto);
  // etapa 1: C2PA e TrustMark, consulta direta
  const registrado = await db.query('select 1 from gerador.midias where id=$1', [id]);
  if (registrado.rowCount && (await c2paIntegro(bruto))) return { origem: 'credenciado' };
  let donoDaMarca: string | undefined;
  const codigo = (await lerMarca(bruto, async (codigo) => {
    donoDaMarca = (await db.query('select id from gerador.midias where trustmark=$1', [codigo])).rows[0]?.id;
    return Boolean(donoDaMarca);
  })) ?? undefined;
  // etapas 2 a 4
  const achado = await buscar(db, 'gerada', bruto);
  if (donoDaMarca && achado?.ref === donoDaMarca) return { origem: 'credenciado', codigo };
  return { origem: donoDaMarca || achado ? 'parcial' : 'nenhum', codigo };
}
