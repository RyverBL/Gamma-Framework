import { useState } from 'react';
import { api, setToken } from '../lib/api';

export default function Login({ onLogin }) {
  const [nome, setNome] = useState('');
  const [senha, setSenha] = useState('');

  async function enviar(rota) {
    const r = await api(rota, { nome: nome.trim(), senha });
    if (r) {
      setToken(r.token);
      onLogin();
    }
  }

  return (
    <div id="login">
      <h1>Y</h1>
      <input placeholder="Usuário" value={nome} onChange={(e) => setNome(e.target.value)} />
      <input type="password" placeholder="Senha (mínimo 8)" value={senha} onChange={(e) => setSenha(e.target.value)} />
      <button className="go" onClick={() => enviar('/login')}>Entrar</button>
      <button onClick={() => enviar('/cadastro')}>Criar conta</button>
    </div>
  );
}
