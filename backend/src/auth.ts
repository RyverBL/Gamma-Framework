import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { PoolClient } from 'pg';

if (!process.env.SECRET) throw new Error('Defina a variável SECRET.');
const SECRET = process.env.SECRET;

export class Erro extends Error {
  constructor(msg: string, public status = 400) { super(msg); }
}

export const assinar = (texto: string) => createHmac('sha256', SECRET).update(texto).digest('hex');
export const igual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export const hashSenha = (senha: string, sal = randomBytes(16).toString('hex')) =>
  `${sal}$${scryptSync(senha, sal, 64).toString('hex')}`;

export function criarToken(id: number) {
  const base = `${id}.${Math.floor(Date.now() / 1000) + 86400}`;
  return { token: `${base}.${assinar(base)}` };
}

export interface Usuario { id: number; nome: string; moderador: boolean }

export async function eu(db: PoolClient, cabecalho = ''): Promise<Usuario> {
  const [id, exp, sig] = cabecalho.replace('Bearer ', '').split('.');
  if (sig && igual(sig, assinar(`${id}.${exp}`)) && Number(exp) > Date.now() / 1000) {
    const { rows } = await db.query('select id,nome,moderador from usuarios where id=$1', [id]);
    if (rows[0]) return rows[0];
  }
  throw new Erro('Faça login novamente.', 401);
}
