import { useEffect, useState } from 'react';
import { api } from './api';

/** Traduz os posts escritos por pessoas; os de exemplo já vêm traduzidos. */
export default function useTraducao(posts, lingua) {
  const [cache, setCache] = useState({});
  const faltam = lingua === 'pt' ? [] : [...new Set(posts.filter((p) => p.id > 0 && p.texto && !(`${lingua}:${p.texto}` in cache)).map((p) => p.texto))].slice(0, 30);
  const chave = faltam.join('\n');

  useEffect(() => {
    if (!chave) return;
    api('/traduzir', { textos: faltam, para: lingua }).then((r) => {
      setCache((c) => ({ ...c, ...Object.fromEntries(faltam.map((t, i) => [`${lingua}:${t}`, r?.textos[i] ?? t])) }));
    });
  }, [chave, lingua]);

  return posts.map((p) => {
    const texto = p.id < 0 ? p.textos?.[lingua] ?? p.texto : cache[`${lingua}:${p.texto}`] ?? p.texto;
    return { ...p, texto, traduzido: p.id > 0 && texto !== p.texto };
  });
}
