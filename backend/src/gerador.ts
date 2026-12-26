import { PoolClient } from 'pg';
import { assinar, igual } from './auth';
import { sha256 } from './db';
import { perto } from './imagem';

export const REGRAS = /\b(nude|naked|nsfw|porn\w*|sexual|nua?|pelad\w*|president\w*|senator|politician|celebrity|lula|bolsonaro|trump|fake (id|passport|document)|counterfeit|gore|beheading|corpse)\b/;

export async function gerar(prompt: string): Promise<Buffer> {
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

export async function registrarMidia(db: PoolClient, bruto: Buffer, ph: string, usuario: number) {
  const id = sha256(bruto);
  const man = JSON.stringify({ sha256: id, modelo: 'flux-1-schnell', quando: Date.now() / 1000 });
  await db.query('insert into gerador.midias values($1,$2,$3) on conflict do nothing', [id, ph, `${man}|${assinar(man)}`]);
  await db.query('insert into gerador.autoria values($1,$2)', [id, usuario]);
  return id;
}

/** Única porta que a rede social usa: somente leitura, sem autoria. */
export async function consultar(db: PoolClient, ph: string, id: string) {
  const conhecidos = await db.query('select phash from gerador.midias');
  const { rows } = await db.query('select manifesto from gerador.midias where id=$1', [id]);
  let credenciado = false;
  if (rows[0]) {
    const corte = rows[0].manifesto.lastIndexOf('|');
    const man = rows[0].manifesto.slice(0, corte);
    credenciado = igual(rows[0].manifesto.slice(corte + 1), assinar(man)) && JSON.parse(man).sha256 === id;
  }
  return { credenciado, ia: credenciado || conhecidos.rows.some((h) => perto(ph, h.phash)) };
}
