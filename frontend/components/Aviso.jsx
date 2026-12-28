import { useState } from 'react';
import { useUI } from '../lib/ui';

export default function Aviso({ tipo = 'avisoRede' }) {
  const u = useUI();
  const [aberto, setAberto] = useState(true);
  if (!aberto) return null;
  const [titulo, itens] = u[tipo];
  return (
    <div className="fundo" onKeyDown={(e) => e.key === 'Escape' && setAberto(false)}>
      <div className="aviso" role="dialog" aria-modal="true" aria-labelledby="aviso-titulo">
        <h2 id="aviso-titulo">{titulo}</h2>
        <ul>{itens.map((i) => <li key={i}>{i}</li>)}</ul>
        <button className="go" autoFocus onClick={() => setAberto(false)}>{u.entendi}</button>
      </div>
    </div>
  );
}
