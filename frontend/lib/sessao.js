// Dados da simulação: ficam no navegador enquanto a aba do site estiver aberta.
// IndexedDB guarda as imagens (o sessionStorage é pequeno demais) e o sessionStorage identifica a sessão.
import { useEffect, useState } from 'react';

const memoria = {};
const ouvintes = {};

export function idSessao() {
  let id = sessionStorage.getItem('sessao');
  if (!id) sessionStorage.setItem('sessao', (id = `${Date.now()}-${Math.random().toString(36).slice(2)}`));
  return id;
}

const banco = () => new Promise((ok, falha) => {
  const r = indexedDB.open('gamma', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('sessao');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => falha(r.error);
});
const pedir = (r) => new Promise((ok, falha) => { r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); });
const loja = async () => (await banco()).transaction('sessao', 'readwrite').objectStore('sessao');

export async function carregar(chave, inicial) {
  if (chave in memoria) return;
  let valor;
  try {
    const id = idSessao();
    const s = await loja();
    valor = await pedir(s.get(`${id}:${chave}`));
    // apaga sobras de sessões com mais de um dia
    for (const k of await pedir((await loja()).getAllKeys()))
      if (!k.startsWith(id) && Date.now() - parseInt(k, 10) > 86_400_000) (await loja()).delete(k);
  } catch { /* sem IndexedDB, fica só na memória */ }
  if (!(chave in memoria)) gravar(chave, valor ?? inicial());
}

export function gravar(chave, novo) {
  const valor = typeof novo === 'function' ? novo(memoria[chave]) : novo;
  memoria[chave] = valor;
  ouvintes[chave]?.forEach((f) => f(valor));
  loja().then((s) => s.put(valor, `${idSessao()}:${chave}`)).catch(() => {});
}

export function useSessao(chave, inicial) {
  const [valor, setValor] = useState(() => memoria[chave]);
  useEffect(() => {
    (ouvintes[chave] ??= new Set()).add(setValor);
    setValor(memoria[chave]); // ao trocar de chave, não mostra os dados da anterior
    carregar(chave, inicial).then(() => setValor(memoria[chave]));
    return () => ouvintes[chave].delete(setValor);
  }, [chave]);
  return [valor, (novo) => gravar(chave, novo)];
}
