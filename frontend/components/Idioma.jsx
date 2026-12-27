'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { textos } from '../lib/textos';

const Contexto = createContext({ lingua: 'pt', t: textos.pt, mudar: () => {} });
const codigos = { pt: 'pt-BR', en: 'en', es: 'es' };
export const useIdioma = () => useContext(Contexto);

export default function Idioma({ children }) {
  const [lingua, setLingua] = useState('pt');
  useEffect(() => {
    try { const salva = localStorage.getItem('lingua'); if (textos[salva]) setLingua(salva); } catch {}
  }, []);
  useEffect(() => { document.documentElement.lang = codigos[lingua]; }, [lingua]);
  const mudar = (nova) => {
    setLingua(nova);
    try { localStorage.setItem('lingua', nova); } catch {}
  };
  return <Contexto.Provider value={{ lingua, t: textos[lingua], mudar }}>{children}</Contexto.Provider>;
}
