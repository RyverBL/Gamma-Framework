'use client';
import { useIdioma } from '../../components/Idioma';
import { detalhes } from '../../lib/detalhes';
import { guia } from '../../lib/guia';
import '../landing.css';

export default function Documentacao() {
  const { t, lingua } = useIdioma();
  const d = detalhes[lingua];
  const [titulo, secoes] = guia[lingua];

  return (
    <div className="landing doc">
      <nav>
        <a href="#introducao">{d.intro}</a>
        <a href="#garantias">{t.garantias}</a>
        <a href="#estrutura">{d.estrutura}</a>
        {t.camadas.map(([nome], i) => <a className="sub" key={i} href={`#camada-${i + 1}`}>{i + 1}. {nome}</a>)}
        <a href="#prototipo">{titulo}</a>
      </nav>
      <main>
        <h1>{t.docTitulo}</h1>
        <h2 id="introducao">{d.intro}</h2>
        {t.intro.map((p, i) => <p key={i}>{p}</p>)}
        <h2 id="garantias">{t.garantias}</h2>
        <p>{t.garantiasTexto}</p>

        <h2 id="estrutura" className="nivel1">{d.estrutura}</h2>
        {t.camadas.map(([nome, resumo, blocos], i) => (
          <section key={i} id={`camada-${i + 1}`}>
            <h3 className="nivel2">{i + 1}. {nome}</h3>
            <p>{resumo}</p>
            {blocos.map(([ator, bloco], n) => (
              <article key={n} className={`detalhe ${ator}`}>
                <h4>{bloco}</h4>
                <small>{t.atores[ator]}</small>
                <p><b>{d.proposta}.</b> {d.camadas[i][n][0]}</p>
                <p><b>{d.prototipo}.</b> {d.camadas[i][n][1]}</p>
              </article>
            ))}
          </section>
        ))}

        <h2 id="prototipo" className="nivel1">{titulo}</h2>
        {secoes.map(([nome, itens]) => (
          <section key={nome}>
            <h3 className="nivel2">{nome}</h3>
            <ul>{itens.map((i) => <li key={i}>{i}</li>)}</ul>
          </section>
        ))}
      </main>
    </div>
  );
}
