import { useEffect, useState } from 'react';
import { useUI } from '../lib/ui';

/** Abre na primeira visita da sessão; depois, só pelo botão. */
export default function Tutorial() {
  const u = useUI();
  const [aberto, setAberto] = useState(false);
  const [pagina, setPagina] = useState(0);
  const [nunca, setNunca] = useState(false);
  const paginas = [u.avisoGerador, u.avisoRede, u.avisoGama, u.avisoBanco];

  useEffect(() => {
    try {
      const nuncaMais = localStorage.getItem('tutorial-nunca') === '1';
      setNunca(nuncaMais);
      if (!nuncaMais && !sessionStorage.getItem('tutorial-visto')) setAberto(true);
    } catch { setAberto(true); }
  }, []);

  function fechar() {
    try {
      sessionStorage.setItem('tutorial-visto', '1');
      nunca ? localStorage.setItem('tutorial-nunca', '1') : localStorage.removeItem('tutorial-nunca');
    } catch {}
    setAberto(false);
  }
  const [titulo, itens] = paginas[pagina];

  return (
    <>
      <button className="abrir-tutorial" onClick={() => { setPagina(0); setAberto(true); }}>? {u.tutorial}</button>
      {aberto && (
        <div className="fundo" onKeyDown={(e) => e.key === 'Escape' && fechar()}>
          <div className="aviso" role="dialog" aria-modal="true" aria-labelledby="tutorial-titulo">
            <small className="mute">{pagina + 1} / {paginas.length}</small>
            <h2 id="tutorial-titulo">{titulo}</h2>
            <ul>{itens.map((i) => <li key={i}>{i}</li>)}</ul>
            <label className="nunca"><input type="checkbox" checked={nunca} onChange={(e) => setNunca(e.target.checked)} />{u.nunca}</label>
            <div className="row">
              <button disabled={pagina === 0} onClick={() => setPagina(pagina - 1)}>← {u.anterior}</button>
              {pagina < paginas.length - 1 && <button onClick={() => setPagina(pagina + 1)}>{u.proximo} →</button>}
              <button className="go" autoFocus onClick={fechar}>{u.continuar}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
