'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useIdioma } from './Idioma';
import SeletorIdioma from './SeletorIdioma';
import ThemeToggle from './ThemeToggle';

export default function Header() {
  const { t } = useIdioma();
  const rota = usePathname();
  return (
    <header className="topo">
      <div>
        <nav>
          <Link href="/" className="logo"><img src="/logo.png" alt="Gamma" width="30" height="28" /><span>Gamma</span></Link>
        </nav>
        <nav>
          <Link href="/documentacao" className={rota === '/documentacao' ? 'ativa' : ''}>{t.docs}</Link>
          <Link href="/simulador" className="principal">{t.abrir}</Link>
          <SeletorIdioma />
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}