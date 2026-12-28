import { useState } from 'react';

export default function Aviso() {
  const [aberto, setAberto] = useState(true);
  if (!aberto) return null;
  return (
    <div className="fundo" onKeyDown={(e) => e.key === 'Escape' && setAberto(false)}>
      <div className="aviso" role="dialog" aria-modal="true" aria-labelledby="aviso-titulo">
        <h2 id="aviso-titulo">Como usar esta rede social de teste</h2>
        <ul>
          <li><b>Contas:</b> não há senha. Escolha @daniel, @marina, @léo ou @admin no campo “Conta”, ou crie um @ novo.</li>
          <li><b>Publicar:</b> escreva um texto e, se quiser, anexe uma imagem pelo ícone na caixa.</li>
          <li><b>Interagir:</b> use os ícones para comentar, repostar e curtir. Nos três pontinhos você denuncia, contesta ou apaga.</li>
          <li><b>Score de risco:</b> passe o mouse (ou toque) no “i” do post. 1 e 2 são liberados, 3 e 4 ficam com alcance limitado e 5 é bloqueado.</li>
          <li><b>Moderar:</b> entre como @admin e abra “Moderação” para manter ou remover.</li>
          <li><b>Para testar:</b> crie uma imagem no gerador, baixe e publique. Depois tente com uma foto sua.</li>
        </ul>
        <button className="go" autoFocus onClick={() => setAberto(false)}>Entendi</button>
      </div>
    </div>
  );
}
