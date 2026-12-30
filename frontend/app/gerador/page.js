'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import Icone from '../../components/Icone';
import { useIdioma } from '../../components/Idioma';
import { TestesGerador } from '../../components/Testes';
import { api } from '../../lib/api';
import Contas from '../../components/Contas';
import { entrar } from '../../lib/conta';
import { registrarGeracao } from '../../lib/registro';
import { useSessao } from '../../lib/sessao';

const textos = {
  pt: { voltar: 'Voltar', titulo: 'Que cena vai sair da sua imaginação?', sub: 'Descreva em inglês. Cada imagem nasce com marca d’água e credenciais de origem.',
    campo: 'Descreva a imagem…', enviar: 'Gerar', baixar: 'Baixar imagem', criando: 'Criando sua imagem…', erro: 'Não consegui gerar essa imagem.', aviso: 'As imagens ficam só nesta sessão. Elas somem quando o site é fechado.', testes: 'Testes',
    ideias: ['A flooded city street at night', 'A lighthouse on a floating island', 'A fox reading a newspaper'] },
  en: { voltar: 'Back', titulo: 'What scene is on your mind?', sub: 'Every image is born with a watermark and provenance credentials.',
    campo: 'Describe the image…', enviar: 'Generate', baixar: 'Download image', criando: 'Creating your image…', erro: 'I could not generate that image.', aviso: 'Images stay only in this session. They are gone when the site is closed.', testes: 'Tests',
    ideias: ['A flooded city street at night', 'A lighthouse on a floating island', 'A fox reading a newspaper'] },
  es: { voltar: 'Volver', titulo: '¿Qué escena tiene en mente?', sub: 'Describa en inglés. Cada imagen nace con marca de agua y credenciales de origen.',
    campo: 'Describa la imagen…', enviar: 'Generar', baixar: 'Descargar imagen', criando: 'Creando su imagen…', erro: 'No pude generar esa imagen.', aviso: 'Las imágenes quedan solo en esta sesión. Desaparecen al cerrar el sitio.', testes: 'Pruebas',
    ideias: ['A flooded city street at night', 'A lighthouse on a floating island', 'A fox reading a newspaper'] },
};

export default function Gerador() {
  const { lingua } = useIdioma();
  const t = textos[lingua];
  const [logado, setLogado] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [perfil, setPerfil] = useSessao('gerador-conta', () => ({ conta: 'daniel', contas: ['daniel', 'marina', 'leo', 'admin'] }));
  const conta = perfil?.conta;
  // cada conta tem a sua conversa
  const [guardados, setItens] = useSessao(`gerador:${conta ?? 'daniel'}`, () => []); // dura enquanto o site estiver aberto
  const itens = guardados ?? [];
  const fim = useRef(null);
  // pedidos interrompidos por recarregar a página não ficam travando o envio
  const ocupado = itens.some((i) => i.gerando && Date.now() - i.id < 120_000);

  useEffect(() => { if (conta) entrar(conta).then(setLogado); }, [conta]);
  useEffect(() => { fim.current?.scrollIntoView({ behavior: 'smooth' }); }, [itens]);

  async function gerar(texto = prompt) {
    const pedido = texto.trim();
    if (!pedido || ocupado) return;
    const id = Date.now();
    setPrompt('');
    setItens((antes) => [...antes, { id, pedido, gerando: true }]);
    const r = await api('/gerador/gerar', { texto: pedido });
    if (r?.ident) registrarGeracao(r.ident);
    setItens((antes) => antes.map((i) => (i.id === id ? { id, pedido, img: r?.img } : i)));
  }

  if (!logado) return <div className="carregando" role="status"><span className="roda" aria-label="Carregando" /></div>;

  return (
    <main className={`chat ${itens.length ? '' : 'vazio'}`}>
      <div className="chat-topo">
        <Link href="/simulador">← {t.voltar}</Link>
        {perfil && (
          <details className="perfil">
            <summary>@{conta}</summary>
            <Contas atual={conta} contas={perfil.contas} onTrocar={(nome) => {
              const limpo = nome.trim().replace(/^@/, '').toLowerCase();
              if (!/^[\p{L}\p{N}_]{2,15}$/u.test(limpo)) return false;
              setPerfil((p) => ({ conta: limpo, contas: p.contas.includes(limpo) ? p.contas : [...p.contas, limpo] }));
              return true;
            }} />
          </details>
        )}
        <details><summary>{t.testes}</summary><TestesGerador /></details>
      </div>

      <div className="conversa" aria-live="polite">
        {!itens.length && (
          <div className="boas-vindas">
            <img src="/logo-y.png" alt="" width="44" />
            <h1>{t.titulo}</h1>
            <p>{t.sub}</p>
          </div>
        )}
        {itens.map((i, n) => (
          <div className="troca" key={i.id}>
            <p className="pedido">{i.pedido}</p>
            {i.gerando && <div className="resposta"><span className="roda" />{t.criando}</div>}
            {!i.gerando && !i.img && <div className="resposta">{t.erro}</div>}
            {i.img && (
              <div className="resposta">
                <img src={i.img} alt={i.pedido} />
                <a className="baixar" href={i.img} download={`gamma-${n + 1}.jpg`} aria-label={t.baixar} title={t.baixar}>
                  <Icone nome="baixar" />
                </a>
              </div>
            )}
          </div>
        ))}
        <div ref={fim} />
      </div>

      <div className="entrada">
        <div className="caixa">
          <textarea rows={2} maxLength={280} placeholder={t.campo} aria-label={t.campo} value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); gerar(); } }} />
          <button className="go" aria-label={t.enviar} title={t.enviar} disabled={ocupado || !prompt.trim()} onClick={() => gerar()}>
            <Icone nome="enviar" />
          </button>
        </div>
        {!itens.length && (
          <div className="ideias">{t.ideias.map((i) => <button key={i} onClick={() => gerar(i)}>{i}</button>)}</div>
        )}
        <small>{t.aviso}</small>
      </div>
    </main>
  );
}
