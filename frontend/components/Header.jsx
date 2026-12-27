'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useIdioma } from './Idioma';
import SeletorIdioma from './SeletorIdioma';
import ThemeToggle from './ThemeToggle';

export default function Header() {
  const { t } = useIdioma();
  const rota = usePathname();
  const [aberto, setAberto] = useState(false);
  useEffect(() => setAberto(false), [rota]); // fecha o menu ao trocar de página
  useEffect(() => {
    document.body.style.overflow = aberto ? 'hidden' : ''; // a página não rola atrás do menu
    return () => { document.body.style.overflow = ''; };
  }, [aberto]);

  const docs = <Link href="/documentacao" className={rota === '/documentacao' ? 'ativa' : ''}>{t.docs}</Link>;

  return (
    <header className="topo" onKeyDown={(e) => e.key === 'Escape' && setAberto(false)}>
      <div>
        <nav>
          <Link href="/" className="logo"><img src="/logo.png" alt="" width="30" height="28" /><span>Gamma</span></Link>
        </nav>
        <nav>
          <div className="so-desktop">{docs}</div>
          <Link href="/simulador" className="principal">{t.abrir}</Link>
          <SeletorIdioma />
          <div className="so-desktop"><ThemeToggle /></div>
          <button className="sanduiche" aria-label={t.menu} aria-expanded={aberto} onClick={() => setAberto(!aberto)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d={aberto ? 'M6 6l12 12M18 6L6 18' : 'M4 6h16M4 12h16M4 18h16'} />
            </svg>
          </button>
        </nav>
      </div>
      {aberto && (
        <div className="menu" onClick={(e) => e.target.closest('a') && setAberto(false)}>
          <h2>{t.projeto}</h2>
          {docs}
          <h2>{t.aparencia}</h2>
          <ThemeToggle claro={t.temaClaro} escuro={t.temaEscuro} />
        </div>
      )}
    </header>
  );
}
