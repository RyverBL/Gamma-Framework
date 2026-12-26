import { createHash } from 'node:crypto';
import { Pool, PoolClient } from 'pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
pool.on('error', (e) => console.error('Conexão ociosa encerrada:', e.message));

export const sha256 = (dado: string | Buffer) => createHash('sha256').update(dado).digest('hex');

export async function tx<T>(fn: (db: PoolClient) => Promise<T>): Promise<T> {
  const db = await pool.connect();
  try {
    await db.query('begin');
    const resultado = await fn(db);
    await db.query('commit');
    return resultado;
  } catch (e) {
    await db.query('rollback');
    throw e;
  } finally {
    db.release();
  }
}

export async function registrar(db: PoolClient, tipo: string, extra: object = {}) {
  await db.query('select pg_advisory_xact_lock(1)');
  const { rows } = await db.query('select elo from log order by n desc limit 1');
  const dados = JSON.stringify({ tipo, quando: Date.now() / 1000, ...extra });
  await db.query('insert into log(dados,elo) values($1,$2)', [dados, sha256((rows[0]?.elo ?? '') + dados)]);
}
