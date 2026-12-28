'use client';
import Link from 'next/link';
import Blocos from '../components/Blocos';
import Celular from '../components/Celular';
import Decisao from '../components/Decisao';
import { useIdioma } from '../components/Idioma';
import './landing.css';

export default function Inicio() {
  const { t } = useIdioma();
  return (
    <div className="landing">
      <main>
        <section className="hero">
          <div className="texto">
            <h1>
              <span className="sobe">{t.frase1}</span>
              <strong className="sobe">{t.frase2} <em>{t.destaque}</em></strong>
            </h1>
            <p className="sobe">{t.resumo}</p>
            <div className="acoes sobe">
              <Link href="/simulador" className="principal">{t.abrir}</Link>
              <Link href="/documentacao" className="contorno">{t.entenda} →</Link>
            </div>
          </div>
          <Celular />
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
      </main>
    </div>
  );
}
