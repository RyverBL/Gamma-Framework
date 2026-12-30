'use client';
import Link from 'next/link';
import { useState } from 'react';
import Aviso from '../../components/Aviso';
import Contas from '../../components/Contas';
import Icone from '../../components/Icone';
import { useIdioma } from '../../components/Idioma';
import PostFoto from '../../components/PostFoto';
import { podeVer } from '../../lib/alcance';
import useRede from '../../lib/useRede';
import useTraducao from '../../lib/useTraducao';
import { useUI } from '../../lib/ui';

function NovaFoto({ onPublicar, onFechar }) {
  const u = useUI();
  const [img, setImg] = useState(null);
  const [legenda, setLegenda] = useState('');
  const [enviando, setEnviando] = useState(false);

  function escolher(e) {
    const arquivo = e.target.files[0];
    e.target.value = '';
    if (!arquivo) return;
    const leitor = new FileReader();
    leitor.onload = () => setImg(leitor.result);
    leitor.readAsDataURL(arquivo);
  }

  async function publicar() {
    setEnviando(true);
    if (await onPublicar(legenda.trim(), img, null)) onFechar();
    else setEnviando(false);
  }

  return (
    <div className="fundo" onKeyDown={(e) => e.key === 'Escape' && onFechar()}>
      <div className="novo-post" role="dialog" aria-modal="true" aria-label={u.novaPub}>
        <div className="novo-topo">
          <h2>{u.novaPub}</h2>
          <button className="icone" aria-label={u.cancelar} onClick={onFechar}>✕</button>
        </div>
        {/* mesmo quadro da foto no feed, para mostrar como vai ficar */}
        <label className="escolher-foto">
          <input type="file" accept="image/*" autoFocus onChange={escolher} />
          {img ? <img src={img} alt="" /> : u.escolher}
        </label>
        <textarea rows={3} maxLength={280} placeholder={u.legenda} aria-label={u.legenda} value={legenda} onChange={(e) => setLegenda(e.target.value)} />
        <div className="novo-rodape">
          <span className="mute">{legenda.length}/280</span>
          <button className="go" disabled={!img || enviando} onClick={publicar}>{u.publicar}</button>
        </div>
      </div>
    </div>
  );
}

export default function Gammagram() {
  const { rede, publicar, agir, trocar, comentar } = useRede('gammagram');
  const [aba, setAba] = useState('all');
  const [postando, setPostando] = useState(false);
  const u = useUI();
  const { lingua } = useIdioma();
  const posts = useTraducao(rede?.posts ?? [], lingua);

  if (!rede) return <div className="carregando" role="status"><span className="roda" aria-label="…" /></div>;

  const eu = { nome: rede.conta, moderador: rede.conta === 'admin' };
  const moderando = aba === 'mod' && eu.moderador;
  const visiveis = posts
    .filter((p) => podeVer(p, eu) && (!moderando || p.denunciado))
    .sort((a, b) => new Date(b.criado) - new Date(a.criado));
  const menu = (id, rotulo, icone) => (
    <button className={aba === id ? 'on' : ''} onClick={() => setAba(id)}><Icone nome={icone} />{rotulo}</button>
  );

  return (
    <div className="app gama">
      <Aviso tipo="avisoGama" />
      <aside>
        <h1 className="marca-gama"><img src="/logo-gammagram.png" alt="" />Gammagram</h1>
        {menu('all', u.inicio, 'inicio')}
        <button onClick={() => setPostando(true)}><Icone nome="novo" />{u.postar}</button>
        {eu.moderador && menu('mod', u.moderacao, 'moderacao')}
        <Link className="botao" href="/simulador"><Icone nome="trocar" />{u.trocar}</Link>
      </aside>
      <main>
        {postando && <NovaFoto onPublicar={async (...dados) => { const ok = await publicar(...dados); if (ok) setAba('all'); return ok; }} onFechar={() => setPostando(false)} />}
        {visiveis.map((p) => <PostFoto key={`${p.id}-${eu.nome}`} post={p} eu={eu.nome} moderando={moderando} onAction={agir} onComment={comentar} />)}
        {!visiveis.length && <p className="mute">{u.vazio}</p>}
      </main>
      <aside className="right"><Contas atual={eu.nome} contas={rede.contas} onTrocar={(n) => { setAba('all'); return trocar(n); }} /></aside>
    </div>
  );
}
