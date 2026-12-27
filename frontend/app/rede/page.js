'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import Composer from '../../components/Composer';
import Login from '../../components/Login';
import Post from '../../components/Post';
import { TestesRede } from '../../components/Testes';
import RightPanel from '../../components/RightPanel';
import { api, getToken, setToken } from '../../lib/api';

export default function Home() {
  const [logado, setLogado] = useState(null);
  const [dados, setDados] = useState(null);
  const [aba, setAba] = useState('all');
  const [busca, setBusca] = useState('');
  const [resposta, setResposta] = useState(null);

  const carregar = useCallback(async () => {
    const r = await api('/feed', null, 'GET');
    if (r) setDados(r);
  }, []);

  useEffect(() => setLogado(Boolean(getToken())), []);
  useEffect(() => { if (logado) carregar(); }, [logado, carregar]);

  if (logado === null) return null;
  if (!logado) return <Login onLogin={() => setLogado(true)} />;
  if (!dados) return <div id="login"><button onClick={carregar}>Carregar feed</button></div>;

  const { eu, posts, usuarios } = dados;
  const sigo = [eu.nome, ...usuarios.filter((u) => u.sigo).map((u) => u.nome)];
  const visiveis = posts
    .filter((p) => {
      if (aba === 'mod') return p.denunciado;
      if (aba === 'following') return sigo.includes(p.u) || p.reps.some((n) => sigo.includes(n));
      return true;
    })
    .filter((p) => `${p.u} ${p.texto}`.toLowerCase().includes(busca.toLowerCase()));

  const agir = async (rota) => { if (await api(rota)) await carregar(); };
  const sair = () => { setToken(null); setDados(null); setLogado(false); };
  const transparencia = async () => {
    const r = await api('/transparencia', null, 'GET');
    if (r) alert(JSON.stringify(r, null, 2));
  };
  const menu = (id, rotulo) => (
    <button className={aba === id ? 'on' : ''} onClick={() => { setAba(id); carregar(); }}>{rotulo}</button>
  );

  return (
    <div className="app">
      <aside>
        <h1>Y</h1>
        {menu('all', 'Início')}
        {menu('following', 'Seguindo')}
        {eu.moderador && menu('mod', 'Moderação')}
        <button onClick={transparencia}>Transparência</button>
        <Link href="/simulador">Trocar aplicação</Link>
        <button onClick={sair}>Sair</button>
      </aside>
      <main>
        <Composer resposta={resposta} onCancel={() => setResposta(null)} onPosted={() => { setResposta(null); carregar(); }} />
        {eu.moderador && <TestesRede />}
        {visiveis.map((p) => (
          <Post key={p.id} post={p} eu={eu.nome} moderando={aba === 'mod'} onReply={setResposta}
            onAction={(id, acao) => agir(`/posts/${id}/${acao}`)} />
        ))}
        {!visiveis.length && <p className="mute">Nada por aqui ainda.</p>}
      </main>
      <RightPanel posts={posts} pessoas={usuarios.filter((u) => u.nome !== eu.nome).slice(0, 8)}
        busca={busca} onSearch={setBusca} onFollow={(nome) => agir(`/seguir/${nome}`)} />
    </div>
  );
}
