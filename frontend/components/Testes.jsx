'use client';
import { useState } from 'react';
import { api } from '../lib/api';

function Resultados({ linhas }) {
  if (!linhas.length) return null;
  const passaram = linhas.filter((l) => l.passou).length;
  const media = linhas.reduce((s, l) => s + l.ms, 0) / linhas.length;
  return (
    <>
      <p><b>{passaram} passaram</b>, {linhas.length - passaram} falharam. Tempo médio: {media.toFixed(media < 10 ? 2 : 0)} ms.</p>
      <div className="tabela">
        <table>
          <thead><tr><th>Caso</th><th>Etapa</th><th>Decisão</th><th>Tempo</th><th>Resultado</th></tr></thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.nome}>
                <td>{l.nome}</td><td>{l.etapa}</td><td>{l.decisao}</td>
                <td>{l.ms.toFixed(l.ms < 10 ? 2 : 0)} ms</td>
                <td className={l.passou ? 'passou' : 'falhou'}>{l.passou ? '✓ Passou' : '✗ Falhou'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function TestesGerador() {
  const [linhas, setLinhas] = useState([]);
  const [rodando, setRodando] = useState(false);

  async function rodar() {
    setRodando(true);
    const r = await api('/testes/gerador');
    if (r) setLinhas(r.resultados);
    setRodando(false);
  }

  return (
    <div className="box testes">
      <h2>Testes dos guardrails</h2>
      <button disabled={rodando} onClick={rodar}>{rodando ? 'Rodando...' : 'Rodar testes'}</button>
      <Resultados linhas={linhas} />
    </div>
  );
}

export function TestesRede() {
  const [img, setImg] = useState(null);
  const [tipo, setTipo] = useState('ia');
  const [linhas, setLinhas] = useState([]);
  const [progresso, setProgresso] = useState('');

  function escolher(e) {
    const arquivo = e.target.files[0];
    if (!arquivo) return;
    const leitor = new FileReader();
    leitor.onload = () => { setImg(leitor.result); setLinhas([]); };
    leitor.readAsDataURL(arquivo);
  }

  async function rodar() {
    setLinhas([]);
    setProgresso('Preparando...');
    const lista = await api('/testes/rede', null, 'GET');
    for (const [i, caso] of (lista?.casos ?? []).entries()) {
      setProgresso(`Caso ${i + 1} de ${lista.casos.length}: ${caso}`);
      const r = await api('/testes/rede', { img, tipo, caso });
      if (!r) break;
      setLinhas((antes) => [...antes, r]);
    }
    setProgresso('');
  }

  return (
    <div className="box testes">
      <h2>Testes de identificação</h2>
      <div className="row">
        <input type="file" accept="image/*" aria-label="Imagem de teste" onChange={escolher} />
        <select value={tipo} onChange={(e) => { setTipo(e.target.value); setLinhas([]); }} aria-label="Tipo da imagem">
          <option value="ia">Imagem de IA</option>
          <option value="real">Foto real</option>
        </select>
        <button disabled={!img || Boolean(progresso)} onClick={rodar}>Rodar testes</button>
      </div>
      {progresso && <p className="mute" aria-live="polite">{progresso}</p>}
      <Resultados linhas={linhas} />
    </div>
  );
}
