import { useState } from 'react';

export default function Aviso() {
  const [aberto, setAberto] = useState(true);
  if (!aberto) return null;
  return (
    <div className="fundo" onKeyDown={(e) => e.key === 'Escape' && setAberto(false)}>
      <div className="aviso" role="dialog" aria-modal="true" aria-labelledby="aviso-titulo">
        <h2 id="aviso-titulo">Como usar esta rede social de teste</h2>
        <ul>
          <li><b>Contas:</b> não há senha. Escolha @daniel, @marina, @leo ou @admin no campo “Conta”, ou crie um @ novo.</li>
          <li><b>Publicar:</b> escreva um texto e, se quiser, anexe uma imagem pelo ícone na caixa.</li>
          <li><b>Interagir:</b> use os ícones para comentar, repostar e curtir. Nos três pontinhos você denuncia, contesta ou apaga.</li>
          <li><b>Score de risco:</b> passe o mouse (ou toque) no “i” de um post de IA. 1: credenciais completas. 2: C2PA não válido, mas confirmada pelos outros identificadores. 3 e 4: alcance limitado por tema sensível, como eleições. 5: só um identificador ou suspeita de IA, retida para revisão. Fotos originais são 0 e não têm etiqueta. Imagens bloqueadas não são publicadas.</li>
          <li><b>Moderar:</b> entre como @admin e abra “Moderação” para manter ou remover.</li>
          <li><b>Para testar:</b> crie uma imagem no gerador, baixe e publique. Depois tente com uma foto sua.</li>
        </ul>
        <button className="go" autoFocus onClick={() => setAberto(false)}>Entendi</button>
      </div>
    </div>
  );
}
