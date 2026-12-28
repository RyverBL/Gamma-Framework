import { useState } from 'react';
import Icone from './Icone';

const efeitos = { 1: 'liberado', 2: 'liberado', 3: 'retido, com alcance limitado', 4: 'retido, com alcance limitado', 5: 'retido para revisão humana' };

export default function Post({ post: p, eu, moderando, onAction, onReply }) {
  const [menu, setMenu] = useState(false);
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
    <article className={p.resposta_a ? 'reply' : ''}>
      <div className="topo-post">
        <span><b>@{p.u}</b> <span className="mute">{new Date(p.criado).toLocaleString('pt-BR')}</span></span>
        <div className="mais" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setMenu(false)}>
          <button className="icone" aria-label="Mais opções" aria-expanded={menu} onClick={() => setMenu(!menu)}><Icone nome="mais" /></button>
          {menu && (
            <div className="menu-post">
              {meu ? item('apagar', 'Apagar') : item('denunciar', 'Denunciar')}
              {meu && (p.ia || p.retido) && item('denunciar', 'Contestar')}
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
              <b>Score de risco {score} de 5</b>: {efeitos[score] ?? 'liberado'}.
              <br />{p.procedencia ?? (p.ia ? 'Identificado como IA.' : 'Sem detalhes de credenciais.')}
            </span>
          </span>
          <span className="tag">{p.ia ? 'Gerado por IA' : 'Em revisão'}</span>
        </div>
      )}
      <p>{p.texto}</p>
      {p.img && <img className="pic" src={p.img} alt={`Imagem de @${p.u}`} />}

      {moderando ? (
        <div className="acoes-mod">
          <button onClick={() => onAction(p.id, 'manter')}>Manter</button>
          <button className="remover" onClick={() => onAction(p.id, 'remover')}>Remover</button>
        </div>
      ) : (
        <div className="acoes-post">
          {icone('responder', 'Comentar', 0, false, () => onReply(p))}
          {icone('repostar', 'Repostar', p.reps.length, p.reps.includes(eu), () => onAction(p.id, 'rep'))}
          {icone('curtir', 'Curtir', p.likes.length, p.likes.includes(eu), () => onAction(p.id, 'like'))}
        </div>
      )}
    </article>
  );
}
