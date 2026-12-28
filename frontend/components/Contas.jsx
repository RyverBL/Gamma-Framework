import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { entrar } from '../lib/conta';
import { useUI } from '../lib/ui';

export default function Contas({ atual, onTroca }) {
  const u = useUI();
  const [contas, setContas] = useState([atual]);
  const [nova, setNova] = useState('');

  useEffect(() => {
    api('/contas', null, 'GET').then((r) => r && setContas(r.contas));
  }, [atual]);

  async function trocar(nome) {
    if (nome.trim() && (await entrar(nome.trim()))) {
      setNova('');
      onTroca();
    }
  }

  return (
    <div className="box contas">
      <h2>{u.conta}</h2>
      <select aria-label="Escolher conta" value={atual} onChange={(e) => trocar(e.target.value)}>
        {contas.map((c) => <option key={c} value={c}>@{c}</option>)}
      </select>
      <div className="row">
        <input placeholder={u.nova} aria-label="Nova conta" value={nova} onChange={(e) => setNova(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && trocar(nova)} />
        <button onClick={() => trocar(nova)}>{u.criar}</button>
      </div>
    </div>
  );
}
