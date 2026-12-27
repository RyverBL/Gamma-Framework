'use client';
import { useState } from 'react';
import { useIdioma } from './Idioma';

const marcas = [[1, 1, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]];

export default function Decisao() {
  const [i, setI] = useState(0);
  const { t } = useIdioma();
  return (
    <div className="painel">
      <div className="casos">
        {t.casos.map(([nome], n) => (
          <button key={n} aria-pressed={n === i} onClick={() => setI(n)}>{nome}</button>
        ))}
      </div>
      <div className="leitura" aria-live="polite">
        {t.sinais.map((s, n) => (
          <p key={s}><span>{s}</span><b className={marcas[i][n] ? 'sim' : ''}>{marcas[i][n] ? t.sim : t.nao}</b></p>
        ))}
        <strong>{t.casos[i][1]}</strong>
      </div>
    </div>
  );
}
