// A rede apenas aplica o alcance que a API do framework decidiu para cada post.
export const alcance = (p) => p.alcance ?? (p.retido ? 0 : 100);

// sorteio estável: a mesma conta sempre vê (ou não vê) o mesmo post
function posicao(texto) {
  let h = 2166136261;
  for (const c of texto) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return (h >>> 0) % 100;
}

/** Autor e moderação sempre veem; os demais, conforme o alcance. */
export const podeVer = (p, eu) => eu.moderador || p.u === eu.nome || posicao(`${p.id}:${eu.nome}`) < alcance(p);
