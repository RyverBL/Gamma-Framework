'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useIdioma } from '../../components/Idioma';
import { sha256, vazio } from '../../lib/registro';
import { useSessao } from '../../lib/sessao';

const textos = {
  pt: { titulo: 'Banco de dados da sessão', sub: 'O que o framework guarda para funcionar. Gere, publique e modere para ver as linhas aparecerem. Tudo some quando o site é fechado.', voltar: 'Voltar', vazio: 'Nenhum registro nesta sessão.', verificar: 'Verificar integridade', ok: 'Cadeia íntegra.', ruim: 'Cadeia adulterada.', restrito: 'Restrito à autoridade competente', local: 'Não compartilhado (interoperabilidade ainda não ativa)', abas: {
    identificadores: ['Identificadores (agente de IA)', 'Camada 2: o que é gravado quando uma imagem é gerada. A autoria fica segregada.'], circulacao: ['Registro de circulação', 'Camada 3: a decisão tomada em cada publicação, sem guardar o conteúdo.'], cofre: ['Cofre forense', 'Camada 5: o arquivo original das mídias removidas, com hash e horário.'], interop: ['Interoperabilidade', 'Camada 6: hashes que seriam compartilhados entre as redes.'], auditoria: ['Cold storage de auditoria', 'Camada 6: eventos encadeados por hash, para detectar adulteração.'] },
    col: { quando: 'Quando', id: 'Arquivo (SHA-256)', pdq: 'PDQ', trustmark: 'TrustMark', manifesto: 'Manifesto C2PA', modelo: 'Modelo', autoria: 'Autoria', rede: 'Rede', imagem: 'Imagem', ia: 'IA', score: 'Score', alcance: 'Alcance', decisao: 'Decisão', arquivo: 'Arquivo', sha256: 'SHA-256', simulado: 'Exemplo', classificacao: 'Classificação', status: 'Situação', evento: 'Evento', resumo: 'Resumo', hash: 'Hash encadeado' } },
  en: { titulo: 'Session database', sub: 'What the framework keeps in order to work. Generate, post and moderate to see rows appear. Everything is gone when the site is closed.', voltar: 'Back', vazio: 'No records in this session.', verificar: 'Verify integrity', ok: 'Chain intact.', ruim: 'Chain tampered with.', restrito: 'Restricted to the competent authority', local: 'Not shared (interoperability not active yet)', abas: {
    identificadores: ['Identifiers (AI agent)', 'Layer 2: what is stored when an image is generated. Authorship is segregated.'], circulacao: ['Circulation record', 'Layer 3: the decision for each post, without keeping the content.'], cofre: ['Forensic vault', 'Layer 5: original files of removed media, with hash and time.'], interop: ['Interoperability', 'Layer 6: hashes that would be shared between networks.'], auditoria: ['Audit cold storage', 'Layer 6: events chained by hash, to detect tampering.'] },
    col: { quando: 'When', id: 'File (SHA-256)', pdq: 'PDQ', trustmark: 'TrustMark', manifesto: 'C2PA manifest', modelo: 'Model', autoria: 'Authorship', rede: 'Network', imagem: 'Image', ia: 'AI', score: 'Score', alcance: 'Reach', decisao: 'Decision', arquivo: 'File', sha256: 'SHA-256', simulado: 'Sample', classificacao: 'Classification', status: 'Status', evento: 'Event', resumo: 'Summary', hash: 'Chained hash' } },
  es: { titulo: 'Base de datos de la sesión', sub: 'Lo que el framework guarda para funcionar. Genere, publique y modere para ver las filas. Todo desaparece al cerrar el sitio.', voltar: 'Volver', vazio: 'Sin registros en esta sesión.', verificar: 'Verificar integridad', ok: 'Cadena íntegra.', ruim: 'Cadena alterada.', restrito: 'Restringido a la autoridad competente', local: 'No compartido (interoperabilidad aún no activa)', abas: {
    identificadores: ['Identificadores (agente de IA)', 'Capa 2: lo que se graba al generar una imagen. La autoría queda separada.'], circulacao: ['Registro de circulación', 'Capa 3: la decisión de cada publicación, sin guardar el contenido.'], cofre: ['Bóveda forense', 'Capa 5: el archivo original de lo eliminado, con hash y hora.'], interop: ['Interoperabilidad', 'Capa 6: hashes que se compartirían entre las redes.'], auditoria: ['Archivo de auditoría', 'Capa 6: eventos encadenados por hash, para detectar alteraciones.'] },
    col: { quando: 'Cuándo', id: 'Archivo (SHA-256)', pdq: 'PDQ', trustmark: 'TrustMark', manifesto: 'Manifiesto C2PA', modelo: 'Modelo', autoria: 'Autoría', rede: 'Red', imagem: 'Imagen', ia: 'IA', score: 'Puntuación', alcance: 'Alcance', decisao: 'Decisión', arquivo: 'Archivo', sha256: 'SHA-256', simulado: 'Ejemplo', classificacao: 'Clasificación', status: 'Estado', evento: 'Evento', resumo: 'Resumen', hash: 'Hash encadenado' } },
};

const colunas = {
  identificadores: ['quando', 'id', 'trustmark', 'pdq', 'manifesto', 'modelo', 'autoria'],
  circulacao: ['quando', 'rede', 'imagem', 'ia', 'score', 'alcance', 'decisao'],
  cofre: ['quando', 'rede', 'arquivo', 'sha256', 'simulado'],
  interop: ['quando', 'rede', 'pdq', 'classificacao', 'status', 'simulado'],
  auditoria: ['quando', 'evento', 'resumo', 'hash'],
};
const curto = (v) => <code title={v}>{v.slice(0, 16)}…</code>;

export default function Banco() {
  const { lingua } = useIdioma();
  const t = textos[lingua];
  const [banco] = useSessao('banco', vazio);
  const [aba, setAba] = useState('identificadores');
  const [integridade, setIntegridade] = useState('');
  if (!banco) return <div className="carregando" role="status"><span className="roda" aria-label="…" /></div>;

  async function verificar() {
    let anterior = '';
    for (const e of banco.auditoria) {
      if ((await sha256(anterior + JSON.stringify([e.quando, e.evento, e.resumo]))) !== e.hash) return setIntegridade(t.ruim);
      anterior = e.hash;
    }
    setIntegridade(t.ok);
  }

  function celula(linha, c) {
    if (c === 'quando') return new Date(linha.quando).toLocaleTimeString();
    if (c === 'autoria') return `🔒 ${t.restrito}`;
    if (c === 'status') return t.local;
    if (c === 'arquivo') return <img src={linha.arquivo} alt="" />;
    const v = linha[c];
    if (v === null || v === undefined || v === '') return '—';
    if (typeof v === 'boolean') return v ? '✓' : '—';
    if (c === 'manifesto') return `${v} bytes`;
    if (c === 'alcance') return `${v}%`;
    return ['id', 'pdq', 'trustmark', 'sha256', 'hash'].includes(c) ? curto(v) : v;
  }

  const linhas = [...banco[aba]].reverse();
  return (
    <main className="banco">
      <Link href="/simulador">← {t.voltar}</Link>
      <h1>{t.titulo}</h1>
      <p className="mute">{t.sub}</p>
      <div className="abas">
        {Object.entries(t.abas).map(([id, [nome]]) => (
          <button key={id} className={aba === id ? 'on' : ''} onClick={() => setAba(id)}>{nome} ({banco[id].length})</button>
        ))}
      </div>
      <div className="box">
        <p>{t.abas[aba][1]}</p>
        {aba === 'auditoria' && <p><button onClick={verificar} disabled={!linhas.length}>{t.verificar}</button> {integridade}</p>}
        {linhas.length ? (
          <div className="tabela">
            <table>
              <thead><tr>{colunas[aba].map((c) => <th key={c}>{t.col[c]}</th>)}</tr></thead>
              <tbody>{linhas.map((l, i) => <tr key={i}>{colunas[aba].map((c) => <td key={c}>{celula(l, c)}</td>)}</tr>)}</tbody>
            </table>
          </div>
        ) : <p className="mute">{t.vazio}</p>}
      </div>
    </main>
  );
}
