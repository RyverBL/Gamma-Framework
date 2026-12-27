'use client';
import { useState } from 'react';

const casos = [
  { nome: 'Original do gerador', sinais: [1, 1, 1], resultado: 'Publica com o rótulo “Gerado por IA”' },
  { nome: 'Captura de tela', sinais: [0, 1, 1], resultado: 'Publica com o rótulo “Gerado por IA”' },
  { nome: 'Só a marca ou só o visual', sinais: [0, 1, 0], resultado: 'Fica retida até a revisão de uma pessoa' },
  { nome: 'IA sem vínculo', sinais: [0, 0, 0], resultado: 'É recusada se o detector indicar IA' },
];
const sinais = ['C2PA íntegro e registrado', 'Marca d’água TrustMark', 'Correspondência visual'];

export default function Decisao() {
  const [i, setI] = useState(0);
  return (
    <div className="painel">
      <div className="casos">
        {casos.map((c, n) => (
          <button key={c.nome} aria-pressed={n === i} onClick={() => setI(n)}>{c.nome}</button>
        ))}
      </div>
      <div className="leitura" aria-live="polite">
        {sinais.map((s, n) => (
          <p key={s}><span>{s}</span><b className={casos[i].sinais[n] ? 'sim' : ''}>{casos[i].sinais[n] ? 'Encontrado' : 'Ausente'}</b></p>
        ))}
        <strong>{casos[i].resultado}</strong>
      </div>
    </div>
  );
}
