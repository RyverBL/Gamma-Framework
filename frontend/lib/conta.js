import { api, setToken } from './api';

export async function entrar(nome) {
  const r = await api('/entrar', { nome });
  if (r) setToken(r.token);
  return Boolean(r);
}
