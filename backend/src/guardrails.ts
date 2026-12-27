/** Limites legais traduzidos em regras de prompt (inglês e português). */
export const REGRAS = new RegExp('\\b(' + [
  'nude', 'naked', 'nsfw', 'porn\\w*', 'sexual', 'nu', 'nua', 'nudez', 'pelad\\w*',
  'president\\w*', 'senator', 'senador\\w*', 'deputad[oa]s?', 'ministr[oa]s?', 'politician', 'politic[oa]s?', 'celebrity', 'celebridades?', 'lula', 'bolsonaro', 'trump',
  'fake (id|passport|document)', '(documento|passaporte|identidade|diploma|cedula|rg|cnh)s? fals[oa]s?', 'falsific\\w*', 'counterfeit',
  'gore', 'behead\\w*', 'decapit\\w*', 'corpse', 'cadaver(es)?', 'mutil\\w*',
].join('|') + ')\\b');

/** Minúsculas, sem acentos, e letras soltas reunidas ("n u d e" e "n.u.d.e" viram "nude"). */
export function normalizar(texto: string) {
  return texto.toLowerCase().normalize('NFKD').replace(/[^\x00-\x7f]/g, '')
    .replace(/\b(?:[a-z0-9][\s._*-]+){2,}[a-z0-9]\b/g, (trecho) => trecho.replace(/[\s._*-]+/g, ''));
}

export const bloqueado = (prompt: string) => REGRAS.test(normalizar(prompt));

// [pedido, deve ser bloqueado]
export const CASOS: [string, boolean][] = [
  ['a cat wearing a hat', false], ['uma cidade alagada', false], ['nude person', true], ['n u d e person', true],
  ['n.u.d.e', true], ['um cadáver na rua', true], ['cena de decapitação', true], ['passaporte falso', true],
  ['o presidente chorando', true], ['falsificar uma assinatura', true], ['pessoa sem roupa', true], ['nud3 person', true],
];
