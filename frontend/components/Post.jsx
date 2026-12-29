import { useIdioma } from './Idioma';
import { useState } from 'react';
import { alcance } from '../lib/alcance';
import Icone from './Icone';
import { useUI } from '../lib/ui';


export default function Post({ post: p, eu, moderando, onAction, onReply, onOpen, detalhe, totalRespostas = 0 }) {
  const [menu, setMenu] = useState(false);
  const u = useUI();
  const { lingua } = useIdioma();
  const meu = p.u === eu;
  // posts antigos não têm score numérico
  const score = /^[0-5]$/.test(p.risco) ? Number(p.risco) : p.retido ? 5 : p.ia ? 1 : 0;

  const item = (acao, rotulo) => (
    <button onClick={() => { setMenu(false); onAction(p.id, acao); }}>{rotulo}</button>
  );
  const icone = (nome, rotulo, total, ativo, onClick) => (
    <button className={`icone ${ativo ? 'ativo' : ''}`} aria-label={rotulo} title={rotulo} onClick={onClick}>
      <Icone nome={nome} cheio={ativo && nome === 'curtir'} />{total > 0 && <span>{total}</span>}
    </button>
  );

  return (
    <article className={`${p.resposta_a ? 'reply' : ''} ${detalhe ? 'detalhado' : 'clicavel'}`}
      onClick={(e) => { if (!detalhe && !e.target.closest('button,a,.dica,.mais') && !window.getSelection().toString()) onOpen(p.id); }}>
      <div className="topo-post">
        <span><b>@{p.u}</b> <a className="mute data" href={`/rede/${p.id}`} onClick={(e) => { e.preventDefault(); onOpen(p.id); }}>{new Date(p.criado).toLocaleString({ pt: 'pt-BR', en: 'en-US', es: 'es-ES' }[lingua])}</a></span>
        <div className="mais" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setMenu(false)}>
          <button className="icone" aria-label={u.opcoes} aria-expanded={menu} onClick={() => setMenu(!menu)}><Icone nome="mais" /></button>
          {menu && (
            <div className="menu-post">
              {meu ? item('apagar', u.apagar) : item('denunciar', u.denunciar)}
              {meu && (p.ia || p.retido) && item('denunciar', u.contestar)}
            </div>
          )}
        </div>
      </div>

      {/* imagens reais não recebem etiqueta */}
      {(p.ia || p.retido) && (
        <div className="rotulo">
          <span className="dica" tabIndex={0} aria-label="Credenciais e score de risco">
            <Icone nome="info" />
            <span role="tooltip">
              <b>{u.score} {score} {u.de}</b>
              <br />{!p.ia && score === 3 ? u.realSensivel : u.credenciais[score]}
            </span>
          </span>
          <span className="tag">{p.ia ? u.geradoIA : u.revisao}</span>
        </div>
      )}
      {alcance(p) > 0 && alcance(p) < 100 && <p className="alcance">{u.alcance.replace('{n}', alcance(p))}</p>}
      {p.revisado && <p className="alcance">{u.revisado}</p>}
      <p>{p.texto}</p>
      {p.traduzido && <small className="mute">{u.traduzido}</small>}
      {p.img && <img className="pic" src={p.img} alt={`@${p.u}`} />}

      {moderando ? (
        <div className="acoes-mod">
          <button onClick={() => onAction(p.id, 'manter')}>{u.manter}</button>
          <button className="remover" onClick={() => onAction(p.id, 'remover')}>{u.remover}</button>
        </div>
      ) : (
        <div className="acoes-post">
          {icone('responder', u.comentar, totalRespostas, false, () => onReply(p))}
          {icone('repostar', u.repostar, p.reps.length, p.reps.includes(eu), () => onAction(p.id, 'rep'))}
          {icone('curtir', u.curtir, p.likes.length, p.likes.includes(eu), () => onAction(p.id, 'like'))}
        </div>
      )}
    </article>
  );
}
