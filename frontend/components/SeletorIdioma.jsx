'use client';
import { useState } from 'react';
import { useIdioma } from './Idioma';

// bandeiras em SVG, porque o Windows não exibe os emojis de bandeira
const Bandeira = ({ de }) => (
  <svg width="24" height="16" viewBox="0 0 24 16" aria-hidden="true">
    {de === 'pt' && <><rect width="24" height="16" fill="#009c3b" /><path d="M12 2l10 6-10 6L2 8z" fill="#ffdf00" /><circle cx="12" cy="8" r="3.4" fill="#002776" /></>}
    {de === 'en' && <><rect width="24" height="16" fill="#b22234" /><path d="M0 3h24M0 6.5h24M0 10h24M0 13.5h24" stroke="#fff" strokeWidth="1.3" /><rect width="11" height="8.6" fill="#3c3b6e" /><path d="M2 2h.1M5.5 2h.1M9 2h.1M3.7 4.3h.1M7.3 4.3h.1M2 6.6h.1M5.5 6.6h.1M9 6.6h.1" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" /></>}
    {de === 'es' && <><rect width="24" height="16" fill="#aa151b" /><rect y="4" width="24" height="8" fill="#f1bf00" /><rect x="5" y="6" width="3" height="4" fill="#aa151b" /></>}
  </svg>
);
const opcoes = [['pt', 'Português'], ['en', 'English'], ['es', 'Español']];

export default function SeletorIdioma() {
  const { lingua, t, mudar } = useIdioma();
  const [aberto, setAberto] = useState(false);
  return (
    <div className="idioma" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setAberto(false)} onKeyDown={(e) => e.key === 'Escape' && setAberto(false)}>
      <button aria-label={t.idioma} aria-expanded={aberto} onClick={() => setAberto(!aberto)}><Bandeira de={lingua} /> ▾</button>
      {aberto && (
        <ul>
          {opcoes.map(([id, nome]) => (
            <li key={id}><button aria-pressed={id === lingua} onClick={() => { mudar(id); setAberto(false); }}><Bandeira de={id} />{nome}</button></li>
          ))}
        </ul>
      )}
    </div>
  );
}
