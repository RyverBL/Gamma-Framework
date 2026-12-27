import Link from 'next/link';
import ThemeToggle from './ThemeToggle';

export default function Header() {
  return (
    <header className="topo">
      <div>
        <Link href="/" className="logo"><img src="/logo.png" alt="" width="30" height="28" />Gamma</Link>
        <nav>
          <Link href="/simulador" className="principal">Abrir simulador</Link>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
