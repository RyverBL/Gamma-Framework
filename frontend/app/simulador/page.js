import Link from 'next/link';

export default function Inicio() {
  return (
    <div id="login">
      <h1>Y</h1>
      <Link href="/">Sobre o projeto</Link>
      <p>Para onde você quer ir?</p>
      <Link className="box" href="/rede">Rede social mock</Link>
      <Link className="box" href="/gerador">Gerador de imagens</Link>
    </div>
  );
}
