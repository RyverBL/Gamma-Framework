// Espelho do banco do framework, só na sessão do navegador.
import { carregar, gravar } from './sessao';

export const vazio = () => ({ identificadores: [], circulacao: [], cofre: [], interop: [], auditoria: [] });

export async function sha256(texto) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

let fila = Promise.resolve(); // grava em ordem, para a cadeia de hashes não se cruzar

function registrar(evento, resumo, linhas = {}) {
  fila = fila.then(async () => {
    await carregar('banco', vazio);
    let atual;
    gravar('banco', (b) => (atual = b));
    const quando = new Date().toISOString();
    const anterior = atual.auditoria.at(-1)?.hash ?? '';
    const hash = await sha256(anterior + JSON.stringify([quando, evento, resumo]));
    gravar('banco', (b) => {
      const novo = { ...b, auditoria: [...b.auditoria, { quando, evento, resumo, hash }] };
      for (const [tabela, linha] of Object.entries(linhas)) novo[tabela] = [...b[tabela], { quando, ...linha }];
      return novo;
    });
  }).catch((e) => console.error(e));
}

export const registrarGeracao = (ident) =>
  registrar('geracao', ident.id.slice(0, 12), { identificadores: ident });

export function registrarPublicacao(rede, a, temImagem) {
  const situacao = a.publicar
    ? { rede, imagem: temImagem, ia: a.ia, score: a.score, alcance: a.alcance, decisao: a.retido ? 'limitado' : 'publicado' }
    : { rede, imagem: temImagem, ia: null, score: null, alcance: 0, decisao: 'recusado' };
  registrar('publicacao', `${rede}: ${situacao.decisao}`, { circulacao: situacao });
}

export const registrarDenuncia = (rede) => registrar('denuncia', rede);

export async function registrarRevisao(rede, decisao, post, hash) {
  if (decisao !== 'remover') return registrar('revisao', `${rede}: manter`);
  const midia = post.original ?? post.img;
  if (!midia) return registrar('revisao', `${rede}: remover (texto)`);
  const simulado = post.id < 0;
  registrar('revisao', `${rede}: remover`, {
    cofre: { rede, sha256: await sha256(midia), arquivo: midia, simulado },
    interop: { rede, pdq: hash, classificacao: post.ia ? 'mídia sintética removida' : 'mídia removida', simulado },
  });
}
