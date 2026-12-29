// Controle de alcance: scores 3 e 4 chegam a 60% do público até a revisão humana; 5 fica retido.
const ALCANCE_REDUZIDO = 60;

export function alcance(p) {
  if (!p.retido) return 100;
  return p.risco === '3' || p.risco === '4' ? ALCANCE_REDUZIDO : 0;
}

// sorteio estável: a mesma conta sempre vê (ou não vê) o mesmo post
function posicao(texto) {
  let h = 2166136261;
  for (const c of texto) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return (h >>> 0) % 100;
}

/** Autor e moderação sempre veem; os demais, conforme o alcance. */
export const podeVer = (p, eu) => eu.moderador || p.u === eu.nome || posicao(`${p.id}:${eu.nome}`) < alcance(p);
