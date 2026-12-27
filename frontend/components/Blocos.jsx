export default function Blocos({ blocos, atores }) {
  return (
    <ul className="blocos">
      {blocos.map(([ator, nome, texto]) => (
        <li key={nome} className={ator}><h4>{nome}</h4><small>{atores[ator]}</small><p>{texto}</p></li>
      ))}
    </ul>
  );
}
