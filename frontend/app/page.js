import Link from 'next/link';
import Decisao from '../components/Decisao';
import ThemeToggle from '../components/ThemeToggle';
import './landing.css';

const camadas = [
  ['Governança', 'Regras de geração recusam pedidos proibidos antes de a imagem existir.'],
  ['Identificação', 'Cada imagem recebe marca d’água, manifesto assinado e impressão digital visual.'],
  ['Mediação', 'A rede social verifica o arquivo original, avalia o risco e registra a decisão.'],
  ['Controle', 'Conteúdo sintético é rotulado e, em risco alto, tem o alcance limitado.'],
  ['Resposta', 'Denúncias chegam a um moderador, e imagens removidas não voltam a circular.'],
  ['Responsabilidade', 'Um log encadeado permite auditar o que foi decidido, sem expor autores.'],
];

export default function Inicio() {
  return (
    <div className="landing">
      <header>
        <Link href="/" className="logo"><img src="/logo.png" alt="" width="30" height="28" />Gamma</Link>
        <div className="marca">
          <Link href="/simulador" className="principal">Abrir simulador</Link>
          <ThemeToggle />
        </div>
      </header>

      <main>
        <section className="abre">
          <h1>Saber de onde veio uma imagem antes que ela circule</h1>
          <p>Gamma é a prova de conceito de um framework contra deepfakes. Um gerador de IA identifica o que cria, e uma rede social confere essas marcas em cada publicação.</p>
          <div className="acoes">
            <Link href="/simulador" className="principal">Abrir simulador</Link>
            <a href="#camadas">Ver as camadas</a>
          </div>
        </section>

        <section>
          <h2>O que acontece quando alguém publica</h2>
          <p>Escolha um caso. Imagens já bloqueadas pela moderação são recusadas em qualquer um deles.</p>
          <Decisao />
        </section>

        <section id="camadas">
          <h2>Seis camadas, sob garantias fundamentais</h2>
          <p>Liberdade de expressão, privacidade e devido processo atravessam todas elas.</p>
          <ol>
            {camadas.map(([nome, texto]) => <li key={nome}><h3>{nome}</h3><p>{texto}</p></li>)}
          </ol>
        </section>

        <section>
          <h2>O que este protótipo ainda não faz</h2>
          <p>O filtro de pedidos é uma lista de palavras, o certificado C2PA é de teste e o detector de IA pode errar. O desempenho em grande escala não foi medido.</p>
        </section>
      </main>
    </div>
  );
}
