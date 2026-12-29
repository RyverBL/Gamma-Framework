const URL = process.env.NEXT_PUBLIC_API_URL;

export const getToken = () => sessionStorage.getItem('t');
export const setToken = (t) => (t ? sessionStorage.setItem('t', t) : sessionStorage.removeItem('t'));

export async function api(rota, corpo, metodo = 'POST') {
  let res;
  try {
    res = await fetch(URL + rota, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
      body: metodo === 'GET' ? undefined : JSON.stringify(corpo ?? {}),
    });
  } catch {
    alert('API indisponível. Ela pode levar um minuto para acordar.');
    return null;
  }
  const json = await res.json().catch(() => ({}));
  if (res.ok) return json;
  if (res.status === 401 && rota !== '/entrar') {
    setToken(null);
    location.reload();
  } else alert(typeof json.detail === 'string' ? json.detail : 'Não foi possível concluir.');
  return null;
}
