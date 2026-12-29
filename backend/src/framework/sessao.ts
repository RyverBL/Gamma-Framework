/** Lista de bloqueio das simulações: fica só na memória da API, separada por sessão, sem gravar no banco. */
import { mesmaCena, orb, Pontos } from '../cascata';
import { parecido, pdq, variantesPdq } from '../identificadores';

const sessoes = new Map<string, { hash: string; pontos: Pontos }[]>();

export async function bloquear(sessao: string, bruto: Buffer) {
  if (!sessoes.has(sessao) && sessoes.size >= 200) sessoes.delete(sessoes.keys().next().value!);
  const lista = sessoes.get(sessao) ?? [];
  lista.push({ hash: await pdq(bruto), pontos: await orb(bruto) });
  sessoes.set(sessao, lista.slice(-30));
}

export async function estaBloqueada(sessao: string, bruto: Buffer) {
  const lista = sessoes.get(sessao);
  if (!lista) return false;
  const variantes = await variantesPdq(bruto);
  if (lista.some((b) => parecido(variantes, b.hash))) return true;
  const consulta = await orb(bruto);
  for (const b of lista) if (await mesmaCena(consulta, b.pontos)) return true;
  return false;
}
