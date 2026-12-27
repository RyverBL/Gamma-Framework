export default function Post({ post: p, eu, moderando, onAction, onReply }) {
  const meu = p.u === eu;
  const botao = (acao, rotulo, ativo) => (
    <button className={ativo ? 'on' : ''} onClick={() => onAction(p.id, acao)}>{rotulo}</button>
  );

  return (
    <article className={p.resposta_a ? 'reply' : ''}>
      <b>@{p.u}</b> <span className="mute">{new Date(p.criado).toLocaleString('pt-BR')}</span>
      {p.ia && <p className="tag">Gerado por IA</p>}
      {p.retido && <p className="mute">Alcance limitado até revisão humana.</p>}
      {p.procedencia && <p className="mute">{p.procedencia}</p>}
      <p>{p.texto}</p>
      {p.img && <img className="pic" src={p.img} alt={`Imagem de @${p.u}`} />}
      <div className="row">
        <button onClick={() => onReply(p)}>Responder</button>
        {botao('rep', `Repostar ${p.reps.length}`, p.reps.includes(eu))}
        {botao('like', `Curtir ${p.likes.length}`, p.likes.includes(eu))}
        {meu ? botao('apagar', 'Apagar') : botao('denunciar', 'Denunciar')}
        {meu && (p.ia || p.retido) && botao('denunciar', 'Contestar')}
        {moderando && botao('manter', 'Manter')}
        {moderando && botao('remover', 'Remover')}
      </div>
    </article>
  );
}
