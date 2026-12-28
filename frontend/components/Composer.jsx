import { useState } from 'react';
import { api } from '../lib/api';
import { useUI } from '../lib/ui';

export default function Composer({ resposta, onCancel, onPosted, onLocal }) {
  const u = useUI();
  const [texto, setTexto] = useState('');
  const [img, setImg] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  function anexar(e) {
    const arquivo = e.target.files[0];
    e.target.value = '';
    if (!arquivo) return;
    const leitor = new FileReader();
    leitor.onload = () => setImg(leitor.result);
    leitor.readAsDataURL(arquivo);
  }

  async function executar(acao) {
    setOcupado(true);
    await acao();
    setOcupado(false);
  }

  const publicar = () => executar(async () => {
    const exemplo = resposta?.id < 0; // comentário em post de exemplo fica só no navegador
    if (exemplo && !img && texto.trim()) onLocal(texto.trim(), resposta.id);
    else if (!(await api('/posts', { texto, img, resposta_a: exemplo ? null : resposta?.id ?? null }))) return;
    setTexto('');
    setImg(null);
    onPosted();
  });

  return (
    <div className="box">
      {resposta && (
        <div className="row mute">
          {u.respondendo} @{resposta.u}
          <button onClick={onCancel}>{u.cancelar}</button>
        </div>
      )}
      <div className="wrap">
        <textarea maxLength={280} placeholder={u.oque} value={texto} onChange={(e) => setTexto(e.target.value)} />
        <label className="clip" title={u.anexar}>
          <input id="file" type="file" accept="image/*" aria-label={u.anexar} onChange={anexar} />🖼
        </label>
      </div>
      {img && (
        <div className="draft">
          <img className="pic" src={img} alt="Prévia" />
          <button id="drop" aria-label={u.remImg} onClick={() => setImg(null)}>×</button>
        </div>
      )}
      <div className="row">
        <span className="mute">{280 - texto.length}</span>
        <button className="go" disabled={ocupado} onClick={publicar}>{u.publicar}</button>
      </div>
    </div>
  );
}
