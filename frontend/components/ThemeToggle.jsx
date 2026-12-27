'use client';

// com "claro" e "escuro", vira um item de menu com texto; sem eles, é o botão com ícone
export default function ThemeToggle({ claro, escuro }) {
  function alternar() {
    const novo = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = novo;
    try { localStorage.setItem('tema', novo); } catch {}
  }
  return (
    claro ? (
      <button className="item-tema" onClick={alternar}>
        <span className="quando-escuro">{claro}</span>
        <span className="quando-claro">{escuro}</span>
      </button>
    ) : (
    <button className="tema" onClick={alternar} aria-label="Alternar entre tema claro e escuro" title="Alternar tema">
      <svg className="quando-escuro" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
      <svg className="quando-claro" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z" />
      </svg>
    </button>
    )
  );
}
