'use client';
import Blocos from '../../components/Blocos';
import { useIdioma } from '../../components/Idioma';
import '../landing.css';

export default function Documentacao() {
  const { t } = useIdioma();
  return (
    <div className="landing doc">
      <nav>
        <a href="#garantias">{t.garantias}</a>
        {t.camadas.map(([nome], i) => <a key={i} href={`#camada-${i + 1}`}>{i + 1}. {nome}</a>)}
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
      </main>
    </div>
  );
}
