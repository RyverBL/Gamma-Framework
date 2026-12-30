import { useState } from 'react';
import { alcance } from '../lib/alcance';
import { useUI } from '../lib/ui';
import { useIdioma } from './Idioma';
import Icone from './Icone';

export default function PostFoto({ post: p, eu, moderando, onAction, onComment, onOpen, detalhe }) {
  const u = useUI();
  const { lingua } = useIdioma();
  const [menu, setMenu] = useState(false);
  const [comentando, setComentando] = useState(false);
  const [texto, setTexto] = useState('');
  const meu = p.u === eu;
  const score = Number(p.risco) || 0;
  const curtiu = p.likes.includes(eu);

  const item = (acao, rotulo) => <button onClick={() => { setMenu(false); onAction(p.id, acao); }}>{rotulo}</button>;
  const enviar = () => { if (texto.trim()) { onComment(p.id, texto.trim()); setTexto(''); } };

  return (
    <article className={`foto-post ${detalhe ? 'detalhado' : 'clicavel'}`}
      onClick={(e) => { if (!detalhe && !e.target.closest('button,a,input,.dica,.mais') && !window.getSelection().toString()) onOpen(p.id); }}>
      <div className="topo-post">
        <span><b>@{p.u}</b> <a className="mute data" href={`/gammagram/${p.id}`} onClick={(e) => { e.preventDefault(); onOpen(p.id); }}>{new Date(p.criado).toLocaleDateString({ pt: 'pt-BR', en: 'en-US', es: 'es-ES' }[lingua])}</a></span>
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
      {(p.ia || p.retido) && (
        <div className="rotulo">
          <span className="dica" tabIndex={0} aria-label={u.score}>
            <Icone nome="info" />
            <span role="tooltip"><b>{u.score} {score} {u.de}</b><br />{!p.ia && score === 3 ? u.realSensivel : u.credenciais[score]}</span>
          </span>
          <span className="tag">{p.ia ? u.geradoIA : u.revisao}</span>
        </div>
      )}
      <img className="quadro" src={p.img} alt={`@${p.u}`} />
      <div className="corpo">
        {moderando ? (
          <div className="acoes-mod">
            <button onClick={() => onAction(p.id, 'manter')}>{u.manter}</button>
            <button className="remover" onClick={() => onAction(p.id, 'remover')}>{u.remover}</button>
          </div>
        ) : (
          <div className="acoes">
            <button className={`icone ${curtiu ? 'ativo' : ''}`} aria-label={u.curtir} aria-pressed={curtiu} onClick={() => onAction(p.id, 'like')}><Icone nome="curtir" cheio={curtiu} /></button>
            <button className="icone" aria-label={u.comentar} onClick={() => setComentando(!comentando)}><Icone nome="responder" /></button>
          </div>
        )}
        <b>{p.likes.length} {u.curtidas}</b>
        {alcance(p) > 0 && alcance(p) < 100 && <p className="alcance">{u.alcance.replace('{n}', alcance(p))}</p>}
        {p.revisado && <p className="alcance">{u.revisado}</p>}
        {p.texto && <p><b>@{p.u}</b> {p.texto}</p>}
        {p.traduzido && <small className="mute">{u.traduzido}</small>}
        {(p.comentarios ?? []).map((c, i) => <p key={i}><b>@{c.u}</b> {c.texto}</p>)}
        {(comentando || detalhe) && !moderando && (
          <div className="comentar">
            <input autoFocus={!detalhe} maxLength={280} placeholder={u.comentario} aria-label={u.comentario} value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && enviar()} />
            <button onClick={enviar}>{u.enviar}</button>
          </div>
        )}
      </div>
    </article>
  );
}
