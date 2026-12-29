import { useState } from 'react';
import { useUI } from '../lib/ui';

export default function Aviso({ tipo = 'avisoRede' }) {
  const u = useUI();
  // aparece uma vez por sessão, para não voltar a cada post aberto
  const [aberto, setAberto] = useState(() => typeof window === 'undefined' || !sessionStorage.getItem(tipo));
  const fechar = () => { sessionStorage.setItem(tipo, '1'); setAberto(false); };
  if (!aberto) return null;
  const [titulo, itens] = u[tipo];
  return (
    <div className="fundo" onKeyDown={(e) => e.key === 'Escape' && fechar()}>
      <div className="aviso" role="dialog" aria-modal="true" aria-labelledby="aviso-titulo">
        <h2 id="aviso-titulo">{titulo}</h2>
        <ul>{itens.map((i) => <li key={i}>{i}</li>)}</ul>
        <button className="go" autoFocus onClick={fechar}>{u.entendi}</button>
      </div>
    </div>
  );
}
