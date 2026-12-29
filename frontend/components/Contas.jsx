import { useState } from 'react';
import { useUI } from '../lib/ui';

export default function Contas({ atual, contas, onTrocar }) {
  const u = useUI();
  const [nova, setNova] = useState('');
  const criar = () => { if (nova.trim() && onTrocar(nova)) setNova(''); };

  return (
    <div className="box contas">
      <h2>{u.conta}</h2>
      <select aria-label={u.conta} value={atual} onChange={(e) => onTrocar(e.target.value)}>
        {contas.map((c) => <option key={c} value={c}>@{c}</option>)}
      </select>
      <div className="row">
        <input placeholder={u.nova} aria-label={u.nova} value={nova} onChange={(e) => setNova(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && criar()} />
        <button onClick={criar}>{u.criar}</button>
      </div>
    </div>
  );
}
