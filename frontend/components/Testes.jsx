'use client';
import { useState } from 'react';
import { api } from '../lib/api';
import { useUI } from '../lib/ui';

const classes = { 'Real': 'passou', 'IA credenciada': 'credenciada', 'IA não credenciada': 'falhou' };
// a resposta sai da decisão, caso a API ainda não a envie pronta
const respostas = { credenciada: 'IA credenciada', 'revisão': 'IA não credenciada', publicada: 'Real' };
const tempo = (ms) => `${ms.toFixed(ms < 10 ? 2 : 0)} ms`;

function Resultados({ linhas, identificacao }) {
  const u = useUI();
  const nomes = { 'Real': u.real, 'IA credenciada': u.cred, 'IA não credenciada': u.naoCred };
  if (!linhas.length) return null;
  const resposta = (l) => l.resposta ?? respostas[l.decisao];
  const media = linhas.reduce((s, l) => s + l.ms, 0) / linhas.length;
  const passaram = linhas.filter((l) => l.passou).length;
  const resumo = identificacao
    ? Object.keys(classes).map((c) => `${nomes[c]}: ${linhas.filter((l) => resposta(l) === c).length}`).join(' · ')
    : `${passaram} ${u.passaram}, ${linhas.length - passaram} ${u.falharam}`;
  return (
    <>
      <p><b>{resumo}</b>. {u.media}: {tempo(media)}.</p>
      <div className="tabela">
        <table>
          <thead>
            <tr><th>{u.caso}</th><th>{u.etapa}</th><th>{identificacao ? u.resposta : u.decisao}</th><th>{u.tempo}</th>{!identificacao && <th>{u.resultado}</th>}</tr>
          </thead>
          <tbody>
            {linhas.map((l) => (
              <tr key={l.nome}>
                <td>{l.nome}</td><td>{l.etapa}</td>
                {identificacao ? <td className={classes[resposta(l)]}>{nomes[resposta(l)]}</td> : <td>{l.decisao}</td>}
                <td>{tempo(l.ms)}</td>
                {!identificacao && <td className={l.passou ? 'passou' : 'falhou'}>{l.passou ? u.passou : u.falhou}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function TestesGerador() {
  const u = useUI();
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
      <h2>{u.testesG}</h2>
      <button disabled={rodando} onClick={rodar}>{rodando ? u.rodando : u.rodar}</button>
      <Resultados linhas={linhas} />
    </div>
  );
}

export function TestesRede() {
  const u = useUI();
  const [img, setImg] = useState(null);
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
      const r = await api('/testes/rede', { img, caso });
      if (!r) break;
      setLinhas((antes) => [...antes, r]);
    }
    setProgresso('');
  }

  return (
    <div className="box testes">
      <h2>{u.testes}</h2>
      <div className="row">
        <input type="file" accept="image/*" aria-label="Imagem de teste" onChange={escolher} />
        <button disabled={!img || Boolean(progresso)} onClick={rodar}>{u.rodar}</button>
      </div>
      {progresso && <p className="mute" aria-live="polite">{progresso}</p>}
      <Resultados linhas={linhas} identificacao />
    </div>
  );
}
