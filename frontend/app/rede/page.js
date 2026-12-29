'use client';
import Link from 'next/link';
import { useState } from 'react';
import Aviso from '../../components/Aviso';
import Composer from '../../components/Composer';
import Contas from '../../components/Contas';
import Icone from '../../components/Icone';
import Post from '../../components/Post';
import RightPanel from '../../components/RightPanel';
import { TestesRede } from '../../components/Testes';
import { useIdioma } from '../../components/Idioma';
import { useUI } from '../../lib/ui';
import useRede from '../../lib/useRede';
import useTraducao from '../../lib/useTraducao';

export default function Rede() {
  const { rede, publicar, agir, trocar, seguir } = useRede();
  const [aba, setAba] = useState('all');
  const [busca, setBusca] = useState('');
  const [resposta, setResposta] = useState(null);
  const u = useUI();
  const { lingua } = useIdioma();
  const traduzidos = useTraducao(rede?.posts ?? [], lingua);

  if (!rede) return <div className="carregando" role="status"><span className="roda" aria-label="Carregando" /></div>;

  const eu = { nome: rede.conta, moderador: rede.conta === 'admin' };
  const seguidos = rede.seguindo[eu.nome] ?? [];
  const usuarios = rede.contas.map((nome) => ({ nome, sigo: seguidos.includes(nome) }));
  const posts = [...traduzidos].sort((a, b) => new Date(b.criado) - new Date(a.criado));
  const sigo = [eu.nome, ...seguidos];
  const moderando = aba === 'mod' && eu.moderador;
  const visiveis = posts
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
        <Composer key={eu.nome} resposta={resposta} onCancel={() => setResposta(null)}
          onPublicar={async (...dados) => { const ok = await publicar(...dados); if (ok) setResposta(null); return ok; }} />
        {eu.moderador && <TestesRede />}
        {visiveis.map((p) => (
          <Post key={p.id} post={p} eu={eu.nome} moderando={moderando} onReply={setResposta}
            onAction={agir} />
        ))}
        {!visiveis.length && <p className="mute">{u.vazio}</p>}
      </main>
      <RightPanel topo={<Contas atual={eu.nome} contas={rede.contas} onTrocar={trocarConta} />} posts={posts}
        pessoas={usuarios.filter((u) => u.nome !== eu.nome).slice(0, 8)}
        busca={busca} onSearch={setBusca} onFollow={seguir} />
    </div>
  );
}
