'use client';
import { useIdioma } from '../../components/Idioma';
import { detalhes } from '../../lib/detalhes';
import { guia } from '../../lib/guia';
import '../landing.css';

const partes = {
  pt: { framework: 'Como funciona o framework (teoria)', simulador: 'Como funciona o simulador', porCamada: 'O que cada camada faz no simulador' },
  en: { framework: 'How the framework works (theory)', simulador: 'How the simulator works', porCamada: 'What each layer does in the simulator' },
  es: { framework: 'Cómo funciona el framework (teoría)', simulador: 'Cómo funciona el simulador', porCamada: 'Qué hace cada capa en el simulador' },
};

export default function Documentacao() {
  const { t, lingua } = useIdioma();
  const d = detalhes[lingua];
  const [, secoes] = guia[lingua];

  const p = partes[lingua];
  const camadas = t.camadas.map(([nome, resumo, blocos], i) => ({ nome, resumo, blocos, i }));

  return (
    <div className="landing doc">
      <nav>
        <a href="#framework">{p.framework}</a>
        <a className="sub" href="#introducao">{d.intro}</a>
        <a className="sub" href="#garantias">{t.garantias}</a>
        {camadas.map((c) => <a className="sub" key={c.i} href={`#camada-${c.i + 1}`}>{c.i + 1}. {c.nome}</a>)}
        <a href="#simulador">{p.simulador}</a>
        {secoes.map(([nome], i) => <a className="sub" key={nome} href={`#sim-${i}`}>{nome}</a>)}
        <a className="sub" href="#sim-camadas">{p.porCamada}</a>
      </nav>
      <main>
        <h1>{t.docTitulo}</h1>

        <h2 id="framework" className="nivel1">{p.framework}</h2>
        <h3 id="introducao" className="nivel2">{d.intro}</h3>
        <p>{t.intro[0]}</p>
        <h3 id="garantias" className="nivel2">{t.garantias}</h3>
        <p>{t.garantiasTexto}</p>
        {camadas.map((c) => (
          <section key={c.i} id={`camada-${c.i + 1}`}>
            <h3 className="nivel2">{c.i + 1}. {c.nome}</h3>
            <p>{c.resumo}</p>
            {c.blocos.map(([ator, bloco], n) => (
              <article key={n} className={`detalhe ${ator}`}>
                <h4>{bloco}</h4>
                <small>{t.atores[ator]}</small>
                <p>{d.camadas[c.i][n][0]}</p>
              </article>
            ))}
          </section>
        ))}

        <h2 id="simulador" className="nivel1">{p.simulador}</h2>
        <p>{t.intro[1]}</p>
        {secoes.map(([nome, itens], i) => (
          <section key={nome} id={`sim-${i}`}>
            <h3 className="nivel2">{nome}</h3>
            <ul>{itens.map((x) => <li key={x}>{x}</li>)}</ul>
          </section>
        ))}
        <section id="sim-camadas">
          <h3 className="nivel2">{p.porCamada}</h3>
          {camadas.map((c) => (
            <div key={c.i}>
              <h4>{c.i + 1}. {c.nome}</h4>
              <ul>{c.blocos.map(([, bloco], n) => <li key={n}><b>{bloco}:</b> {d.camadas[c.i][n][1]}</li>)}</ul>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
