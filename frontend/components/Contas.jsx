import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { entrar } from '../lib/conta';

export default function Contas({ atual, onTroca }) {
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
      <h2>Conta</h2>
      <select aria-label="Escolher conta" value={atual} onChange={(e) => trocar(e.target.value)}>
        {contas.map((c) => <option key={c} value={c}>@{c}</option>)}
      </select>
      <div className="row">
        <input placeholder="@novaconta" aria-label="Nova conta" value={nova} onChange={(e) => setNova(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && trocar(nova)} />
        <button onClick={() => trocar(nova)}>Criar</button>
      </div>
    </div>
  );
}
