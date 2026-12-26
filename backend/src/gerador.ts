import { PoolClient } from 'pg';
import { sha256 } from './db';
import { assinarC2PA, c2paIntegro, lerMarca, marcar, parecido, pdq } from './identificadores';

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
  const assinada = await assinarC2PA(imagem);
  return { imagem: assinada, codigo, hash: await pdq(assinada) };
}

export async function registrarMidia(db: PoolClient, m: Awaited<ReturnType<typeof gerar>>, usuario: number) {
  const id = sha256(m.imagem);
  const manifesto = JSON.stringify({ sha256: id, modelo: 'flux-1-schnell', quando: Date.now() / 1000 });
  await db.query('insert into gerador.midias(id,pdq,trustmark,manifesto) values($1,$2,$3,$4)', [id, m.hash, m.codigo, manifesto]);
  await db.query('insert into gerador.autoria values($1,$2)', [id, usuario]);
  return id;
}

/** Única porta que a rede social usa: somente leitura, sem autoria. */
export async function consultar(db: PoolClient, bruto: Buffer, hashes: string[]) {
  const { rows } = await db.query('select id,pdq,trustmark from gerador.midias');
  const marca = await lerMarca(bruto, new Set<string>(rows.map((m) => m.trustmark)));
  const id = sha256(bruto);
  // C2PA: manifesto íntegro e arquivo idêntico a um que este gerador registrou
  const c2pa = rows.some((m) => m.id === id) && (await c2paIntegro(bruto));
  // Sem C2PA: exige TrustMark e PDQ apontando para o MESMO registro
  const ambos = rows.some((m) => m.trustmark === marca && parecido(hashes, m.pdq));
  const algum = rows.some((m) => m.trustmark === marca || parecido(hashes, m.pdq));
  return { credenciado: c2pa || ambos, ia: c2pa || algum };
}