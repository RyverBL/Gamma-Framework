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

function NovaFoto({ onPublicar }) {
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
    if (await onPublicar(legenda.trim(), img, null)) { setImg(null); setLegenda(''); }
    setEnviando(false);
  }

  return (
    <div className="box">
      <h2>{u.novaPub}</h2>
      {img ? (
        <div className="draft"><img className="pic" src={img} alt="" /><button id="drop" aria-label={u.remImg} onClick={() => setImg(null)}>×</button></div>
      ) : (
        <label className="escolher-foto"><input type="file" accept="image/*" onChange={escolher} />{u.escolher}</label>
      )}
      <div className="row"><input maxLength={280} style={{ flex: 1, minWidth: 0 }} placeholder={u.legenda} aria-label={u.legenda} value={legenda} onChange={(e) => setLegenda(e.target.value)} />
        <button className="go" disabled={!img || enviando} onClick={publicar}>{u.publicar}</button></div>
    </div>
  );
}

export default function Gamagram() {
  const { rede, publicar, agir, trocar, comentar } = useRede('gamagram');
  const [aba, setAba] = useState('all');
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
        <h1 className="marca-gama"><img src="/logo-gamagram.png" alt="" />Gamagram</h1>
        {menu('all', u.inicio, 'inicio')}
        {eu.moderador && menu('mod', u.moderacao, 'moderacao')}
        <Link className="botao" href="/simulador"><Icone nome="trocar" />{u.trocar}</Link>
      </aside>
      <main>
        {!moderando && <NovaFoto key={eu.nome} onPublicar={publicar} />}
        {visiveis.map((p) => <PostFoto key={`${p.id}-${eu.nome}`} post={p} eu={eu.nome} moderando={moderando} onAction={agir} onComment={comentar} />)}
        {!visiveis.length && <p className="mute">{u.vazio}</p>}
      </main>
      <aside className="right"><Contas atual={eu.nome} contas={rede.contas} onTrocar={(n) => { setAba('all'); return trocar(n); }} /></aside>
    </div>
  );
}
