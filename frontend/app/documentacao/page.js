'use client';
import Blocos from '../../components/Blocos';
import { useIdioma } from '../../components/Idioma';
import { guia } from '../../lib/guia';
import '../landing.css';

export default function Documentacao() {
  const { t, lingua } = useIdioma();
  const [titulo, secoes] = guia[lingua];
  return (
    <div className="landing doc">
      <nav>
        <a href="#garantias">{t.garantias}</a>
        {t.camadas.map(([nome], i) => <a key={i} href={`#camada-${i + 1}`}>{i + 1}. {nome}</a>)}
        <a href="#prototipo">{titulo}</a>
      </nav>
      <main>
        <h1>{t.docTitulo}</h1>
        {t.intro.map((p, i) => <p key={i}>{p}</p>)}
        <h2 id="garantias">{t.garantias}</h2>
        <p>{t.garantiasTexto}</p>
        {t.camadas.map(([nome, resumo, blocos], i) => (
          <section key={i} id={`camada-${i + 1}`}>
            <h2>{i + 1}. {nome}</h2>
            <p>{resumo}</p>
            <Blocos blocos={blocos} atores={t.atores} />
          </section>
        ))}
        <h2 id="prototipo">{titulo}</h2>
        {secoes.map(([nome, itens]) => (
          <section key={nome}>
            <h3>{nome}</h3>
            <ul>{itens.map((i) => <li key={i}>{i}</li>)}</ul>
          </section>
        ))}
      </main>
    </div>
  );
}
