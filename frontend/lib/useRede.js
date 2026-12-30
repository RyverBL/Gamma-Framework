// A rede Y simulada: contas, posts e moderação existem só na sessão. A API apenas avalia cada publicação.
import { useEffect } from 'react';
import { api } from './api';
import { entrar } from './conta';
import { registrarDenuncia, registrarPublicacao, registrarRevisao } from './registro';
import { idSessao, useSessao } from './sessao';
import { novoExemplo, postsIniciais } from './exemplos';

const inicial = (soFotos) => ({ conta: 'daniel', contas: ['daniel', 'marina', 'leo', 'admin'], seguindo: {}, posts: postsIniciais(soFotos) });
const alternar = (lista, nome) => (lista.includes(nome) ? lista.filter((n) => n !== nome) : [...lista, nome]);

export default function useRede(nomeRede = 'y') {
  const soFotos = nomeRede === 'gammagram';
  const [rede, setRede] = useSessao(soFotos ? 'gammagram' : 'rede', () => inicial(soFotos));
  const conta = rede?.conta;
  const mudarPosts = (f) => setRede((r) => ({ ...r, posts: f(r.posts).slice(0, 40) }));

  // o acesso à API usa @admin para moderar e testar; as demais contas existem só no navegador
  const acesso = () => entrar(conta === 'admin' ? 'admin' : 'daniel');
  useEffect(() => { if (conta) acesso(); }, [conta]);

  useEffect(() => {
    if (!conta) return;
    const relogio = setInterval(() => mudarPosts((posts) => [...novoExemplo(conta, posts, soFotos), ...posts]), 45_000);
    return () => clearInterval(relogio);
  }, [conta]);

  async function publicar(texto, img, respostaA) {
    const a = await api('/simulador/publicar', { texto, img, sessao: idSessao(), rede: nomeRede });
    if (!a) return false;
    registrarPublicacao(nomeRede, a, Boolean(img));
    if (!a.publicar) { alert(a.motivo); return false; }
    mudarPosts((posts) => [{
      id: Date.now(), u: conta, texto, img: a.imagem, original: img, ia: a.ia, risco: String(a.score), alcance: a.alcance, retido: a.retido,
      denunciado: a.retido, procedencia: a.procedencia, resposta_a: respostaA, criado: new Date().toISOString(), likes: [], reps: [],
    }, ...posts]);
    return true;
  }

  async function agir(id, acao) {
    const alvo = rede.posts.find((p) => p.id === id);
    if (!alvo) return;
    let liberado = 100, hash = null; // posts de exemplo são simulados no navegador
    // moderação de posts publicados passa pelas regras do framework
    if (id > 0 && (acao === 'manter' || acao === 'remover')) {
      const r = await api('/simulador/moderar', { decisao: acao, img: alvo.original ?? null, ia: alvo.ia, sessao: idSessao(), rede: nomeRede });
      if (!r) return;
      if (acao === 'manter') liberado = r.alcance;
      hash = r.hash;
    }
    if (acao === 'denunciar') registrarDenuncia(nomeRede);
    if (acao === 'manter' || acao === 'remover') registrarRevisao(nomeRede, acao, alvo, hash);
    mudarPosts((posts) => {
      if (acao === 'apagar' || acao === 'remover') return posts.filter((p) => p.id !== id);
      return posts.map((p) => {
        if (p.id !== id) return p;
        if (acao === 'like') return { ...p, likes: alternar(p.likes, conta) };
        if (acao === 'rep') return { ...p, reps: alternar(p.reps, conta) };
        if (acao === 'denunciar') return { ...p, denunciado: true };
        // a revisão humana libera o alcance total; o score continua registrando o que foi encontrado
        return { ...p, denunciado: false, retido: false, revisado: true, alcance: liberado };
      });
    });
  }

  function trocar(nome) {
    const limpo = nome.trim().replace(/^@/, '').toLowerCase();
    if (!/^[\p{L}\p{N}_]{2,15}$/u.test(limpo)) return alert('2–15: a-z, 0-9, _');
    setRede((r) => ({ ...r, conta: limpo, contas: r.contas.includes(limpo) ? r.contas : [...r.contas, limpo] }));
    return true;
  }

  const seguir = (nome) => setRede((r) => ({ ...r, seguindo: { ...r.seguindo, [r.conta]: alternar(r.seguindo[r.conta] ?? [], nome) } }));

  const comentar = (id, texto) => mudarPosts((posts) => posts.map((p) => (p.id === id ? { ...p, comentarios: [...(p.comentarios ?? []), { u: conta, texto }] } : p)));

  return { rede, publicar, agir, trocar, seguir, comentar };
}
