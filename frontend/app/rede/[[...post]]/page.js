'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Aviso from '../../../components/Aviso';
import Composer from '../../../components/Composer';
import Contas from '../../../components/Contas';
import Icone from '../../../components/Icone';
import Post from '../../../components/Post';
import RightPanel from '../../../components/RightPanel';
import { TestesRede } from '../../../components/Testes';
import { useIdioma } from '../../../components/Idioma';
import { useUI } from '../../../lib/ui';
import { podeVer } from '../../../lib/alcance';
import useRede from '../../../lib/useRede';
import useTraducao from '../../../lib/useTraducao';

export default function Rede() {
  const { rede, publicar, agir, trocar, seguir } = useRede();
  const [aba, setAba] = useState('all');
  const [busca, setBusca] = useState('');
  const [resposta, setResposta] = useState(null);
  const u = useUI();
  const { lingua } = useIdioma();
  const traduzidos = useTraducao(rede?.posts ?? [], lingua);

  // cada post tem o endereço /rede/<id>; pushState mantém a tela montada, sem perder aba, busca e rolagem
  const rota = usePathname();
  const aberto = rota.startsWith('/rede/') ? Number(rota.slice(6)) : null;
  const rolagem = useRef(0);
  useEffect(() => { window.scrollTo(0, aberto === null ? rolagem.current : 0); }, [aberto]);
  const abrirPost = (id) => {
    if (aberto === null) rolagem.current = window.scrollY;
    window.history.pushState({ deDentro: true }, '', `/rede/${id}`);
  };
  const voltar = () => (window.history.state?.deDentro ? window.history.back() : window.history.pushState({}, '', '/rede'));

  if (!rede) return <div className="carregando" role="status"><span className="roda" aria-label="Carregando" /></div>;

  const eu = { nome: rede.conta, moderador: rede.conta === 'admin' };
  const seguidos = rede.seguindo[eu.nome] ?? [];
  const usuarios = rede.contas.map((nome) => ({ nome, sigo: seguidos.includes(nome) }));
  const posts = [...traduzidos].sort((a, b) => new Date(b.criado) - new Date(a.criado));
  const sigo = [eu.nome, ...seguidos];
  const visiveisParaMim = posts.filter((p) => podeVer(p, eu));
  const post = aberto === null ? null : visiveisParaMim.find((p) => p.id === aberto);
  const respostas = post ? visiveisParaMim.filter((p) => p.resposta_a === post.id).reverse() : [];
  const moderando = aba === 'mod' && eu.moderador;
  const visiveis = visiveisParaMim
    .filter((p) => {
      if (moderando) return p.denunciado;
      if (aba === 'following') return sigo.includes(p.u) || p.reps.some((n) => sigo.includes(n));
      return true;
    })
    .filter((p) => `${p.u} ${p.texto}`.toLowerCase().includes(busca.toLowerCase()));

  const trocarConta = (nome) => { const ok = trocar(nome); if (ok) { setAba('all'); setResposta(null); } return ok; };
  const menu = (id, rotulo, icone) => (
    <button className={aba === id ? 'on' : ''} onClick={() => { setAba(id); }}><Icone nome={icone} />{rotulo}</button>
  );

  const cartao = (p, detalhe) => (
    <Post key={p.id} post={p} eu={eu.nome} moderando={moderando} detalhe={detalhe} onReply={detalhe ? () => document.querySelector('textarea')?.focus() : setResposta}
      totalRespostas={posts.filter((r) => r.resposta_a === p.id).length} onOpen={abrirPost}
      onAction={(id, acao) => { agir(id, acao); if (detalhe && (acao === 'apagar' || acao === 'remover')) voltar(); }} />
  );

  return (
    <div className="app">
      <Aviso />
      <aside>
        <h1><img className="logo-y" src="/logo-y.png" alt="Y" /></h1>
        {menu('all', u.inicio, 'inicio')}
        {menu('following', u.seguindo, 'seguindo')}
        {eu.moderador && menu('mod', u.moderacao, 'moderacao')}
        <Link className="botao" href="/simulador"><Icone nome="trocar" />{u.trocar}</Link>
      </aside>
      <main>
        {aberto === null ? (
          <>
            <Composer key={eu.nome} resposta={resposta} onCancel={() => setResposta(null)}
              onPublicar={async (...dados) => { const ok = await publicar(...dados); if (ok) setResposta(null); return ok; }} />
            {eu.moderador && <TestesRede />}
            {visiveis.map((p) => cartao(p))}
            {!visiveis.length && <p className="mute">{u.vazio}</p>}
          </>
        ) : (
          <>
            <button className="voltar" onClick={voltar}>← {u.voltar}</button>
            {!post && <p className="mute">{u.naoEncontrado}</p>}
            {post && (
              <>
                {post.resposta_a && <button className="voltar" onClick={() => abrirPost(post.resposta_a)}>↑ {u.original}</button>}
                {cartao(post, true)}
                <Composer key={`${eu.nome}-${post.id}`} resposta={post} onPublicar={publicar} />
                <h2>{u.respostas}</h2>
                {respostas.map((p) => cartao(p))}
                {!respostas.length && <p className="mute">{u.semRespostas}</p>}
              </>
            )}
          </>
        )}
      </main>
      <RightPanel topo={<Contas atual={eu.nome} contas={rede.contas} onTrocar={trocarConta} />} posts={posts}
        pessoas={usuarios.filter((u) => u.nome !== eu.nome).slice(0, 8)}
        busca={busca} onSearch={setBusca} onFollow={seguir} />
    </div>
  );
}
