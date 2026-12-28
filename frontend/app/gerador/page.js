'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { entrar } from '../../lib/conta';
import { TestesGerador } from '../../components/Testes';
import { api, getToken } from '../../lib/api';

export default function Gerador() {
  const [logado, setLogado] = useState(null);
  const [prompt, setPrompt] = useState('');
  const [img, setImg] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (getToken()) setLogado(true);
    else entrar('daniel').then(setLogado);
  }, []);

  async function gerar() {
    setOcupado(true);
    const r = await api('/gerador/gerar', { texto: prompt });
    if (r) setImg(r.img);
    setOcupado(false);
  }

  if (logado === null) return null;
  if (!logado) return <div className="carregando" role="status"><span className="roda" aria-label="Carregando" /></div>;

  return (
    <>
    <div id="login">
      <Link href="/simulador">← Voltar</Link>
      <h2>Gerador de imagens</h2>
      <textarea placeholder="Descreva a imagem, em inglês" maxLength={280} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      <button className="go" disabled={ocupado} onClick={gerar}>{ocupado ? 'Gerando...' : 'Gerar'}</button>
      {img && (
        <>
          <img className="pic" src={img} alt="Imagem gerada" />
          <a href={img} download="gerada.jpg">Baixar imagem</a>
        </>
      )}
    </div>
    <TestesGerador />
    </>
  );
}
