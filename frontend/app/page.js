'use client';
import Link from 'next/link';
import Blocos from '../components/Blocos';
import Decisao from '../components/Decisao';
import { useIdioma } from '../components/Idioma';
import './landing.css';

export default function Inicio() {
  const { t } = useIdioma();
  return (
    <div className="landing">
      <main>
        <section className="abre">
          <h1>{t.titulo}</h1>
          <p>{t.resumo}</p>
          <div className="acoes">
            <Link href="/simulador" className="principal">{t.abrir}</Link>
            <a href="#camadas">{t.ver}</a>
          </div>
        </section>
        <section>
          <h2>{t.publica}</h2>
          <p>{t.publicaTexto}</p>
          <Decisao />
        </section>
        <section id="camadas">
          <h2>{t.camadasTitulo}</h2>
          <p>{t.camadasTexto}</p>
          {t.camadas.map(([nome, resumo, blocos], i) => (
            <details key={i}>
              <summary><b>{i + 1}</b><h3>{nome}</h3><span>{resumo}</span></summary>
              <Blocos blocos={blocos} atores={t.atores} />
            </details>
          ))}
        </section>
        <section>
          <h2>{t.limites}</h2>
          <p>{t.limitesTexto}</p>
        </section>
      </main>
    </div>
  );
}
