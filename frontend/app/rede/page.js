'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import Aviso from '../../components/Aviso';
import Composer from '../../components/Composer';
import Contas from '../../components/Contas';
import Icone from '../../components/Icone';
import Post from '../../components/Post';
import RightPanel from '../../components/RightPanel';
import { TestesRede } from '../../components/Testes';
import { api, getToken } from '../../lib/api';
import { entrar } from '../../lib/conta';
import { useIdioma } from '../../components/Idioma';
import { useUI } from '../../lib/ui';
import useTraducao from '../../lib/useTraducao';
import useExemplos from '../../lib/useExemplos';

export default function Rede() {
  const [dados, setDados] = useState(null);
  const [aba, setAba] = useState('all');
  const [busca, setBusca] = useState('');
  const [resposta, setResposta] = useState(null);
  const [falhou, setFalhou] = useState(false);

  const exemplos = useExemplos(dados?.eu.nome);
  const u = useUI();
  const { lingua } = useIdioma();
  const traduzidos = useTraducao([...(dados?.posts ?? []), ...exemplos.posts], lingua);

  const carregar = useCallback(async () => {
    const r = await api('/feed', null, 'GET');
    if (r) setDados(r);
    setFalhou(!r);
  }, []);

  // começa como @daniel quando ainda não há conta escolhida
  const iniciar = useCallback(async () => {
    setFalhou(false);
    if (getToken() || (await entrar('daniel'))) await carregar();
    else setFalhou(true);
  }, [carregar]);
  useEffect(() => { iniciar(); }, [iniciar]);

  if (!dados) return (
    <div className="carregando" role="status">
      {falhou ? <button onClick={iniciar}>{u.tentar}</button> : <span className="roda" aria-label="Carregando" />}
    </div>
  );

  const { eu, usuarios } = dados;
  // posts do banco junto com os de exemplo, do mais novo ao mais antigo
  const posts = [...traduzidos].sort((a, b) => new Date(b.criado) - new Date(a.criado));
  const sigo = [eu.nome, ...usuarios.filter((u) => u.sigo).map((u) => u.nome)];
  const moderando = aba === 'mod' && eu.moderador;
  const visiveis = posts
    .filter((p) => {
      if (moderando) return p.denunciado;
      if (aba === 'following') return sigo.includes(p.u) || p.reps.some((n) => sigo.includes(n));
      return true;
    })
    .filter((p) => `${p.u} ${p.texto}`.toLowerCase().includes(busca.toLowerCase()));

  const agir = async (rota) => { if (await api(rota)) await carregar(); };
  const trocouConta = () => { setAba('all'); setResposta(null); carregar(); };
  const menu = (id, rotulo, icone) => (
    <button className={aba === id ? 'on' : ''} onClick={() => { setAba(id); carregar(); }}><Icone nome={icone} />{rotulo}</button>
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
        <Composer key={eu.nome} resposta={resposta} onCancel={() => setResposta(null)} onLocal={exemplos.responder} onPosted={() => { setResposta(null); carregar(); }} />
        {eu.moderador && <TestesRede />}
        {visiveis.map((p) => (
          <Post key={p.id} post={p} eu={eu.nome} moderando={moderando} onReply={setResposta}
            onAction={(id, acao) => (id < 0 ? exemplos.agir(id, acao, eu.nome) : agir(`/posts/${id}/${acao}`))} />
        ))}
        {!visiveis.length && <p className="mute">{u.vazio}</p>}
      </main>
      <RightPanel topo={<Contas atual={eu.nome} onTroca={trocouConta} />} posts={posts}
        pessoas={usuarios.filter((u) => u.nome !== eu.nome).slice(0, 8)}
        busca={busca} onSearch={setBusca} onFollow={(nome) => agir(`/seguir/${encodeURIComponent(nome)}`)} />
    </div>
  );
}
