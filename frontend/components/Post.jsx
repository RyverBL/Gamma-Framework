import { useState } from 'react';
import Icone from './Icone';

const efeitos = { 1: 'liberado', 2: 'liberado', 3: 'retido, com alcance limitado', 4: 'retido, com alcance limitado' };

export default function Post({ post: p, eu, moderando, onAction, onReply }) {
  const [menu, setMenu] = useState(false);
  const meu = p.u === eu;
  // posts antigos não têm score numérico
  const score = Number(p.risco) || (p.retido ? (p.ia ? 4 : 3) : p.ia ? 2 : 1);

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
              {moderando && item('manter', 'Manter')}
              {moderando && item('remover', 'Remover e bloquear')}
            </div>
          )}
        </div>
      </div>

      {(p.ia || p.retido || p.img) && (
        <div className="rotulo">
          <span className="tag">{p.ia ? 'Gerado por IA' : p.retido ? 'Em revisão' : 'Imagem'}</span>
          <span className="dica" tabIndex={0} aria-label="Credenciais e score de risco">
            <Icone nome="info" />
            <span role="tooltip">
              <b>Score de risco {score} de 5</b>: {efeitos[score] ?? 'bloqueado'}.
              <br />{p.procedencia ?? (p.ia ? 'Identificado como IA.' : 'Sem detalhes de credenciais.')}
            </span>
          </span>
        </div>
      )}
      <p>{p.texto}</p>
      {p.img && <img className="pic" src={p.img} alt={`Imagem de @${p.u}`} />}

      <div className="acoes-post">
        {icone('responder', 'Comentar', 0, false, () => onReply(p))}
        {icone('repostar', 'Repostar', p.reps.length, p.reps.includes(eu), () => onAction(p.id, 'rep'))}
        {icone('curtir', 'Curtir', p.likes.length, p.likes.includes(eu), () => onAction(p.id, 'like'))}
      </div>
    </article>
  );
}
