/**
 * Regras do framework para QUALQUER rede social. Mudou uma regra, muda aqui e vale para todas.
 * A rede cuida das próprias contas e posts; o framework decide o que fazer com cada publicação.
 */
import { PoolClient } from 'pg';
import { Erro } from '../auth';
import { buscar, indexar } from '../cascata';
import { registrar, sha256 } from '../db';
import { consultar } from '../gerador';
import { lerC2PA, pdq, reassinarC2PA } from '../identificadores';
import { abrir, comprimir, probIA } from '../imagem';
import { bloquear, estaBloqueada } from './sessao';

const SENSIVEL = /\b(eleic\w*|voto|urna|vacina\w*|saude|surto|pix|investi\w*|urgente|golpe)\b/;
const norm = (t: string) => t.toLowerCase().normalize('NFKD').replace(/[^\x00-\x7f]/g, '');

// com `sessao`, o bloqueio vale só para aquela simulação e não vai para o banco
// Controle de alcance (percentual do público). A rede aplica; a regra é decidida só aqui.
const ALCANCE_REDUZIDO = Number(process.env.ALCANCE_REDUZIDO ?? 60);
const alcanceDo = (score: number) => (score === 5 ? 0 : score >= 3 ? ALCANCE_REDUZIDO : 100);

export interface Publicacao { rede: string; texto: string; img: string | null; sessao?: string }
export type Avaliacao =
  | { publicar: false; motivo: string }
  | { publicar: true; ia: boolean; score: number; alcance: number; retido: boolean; procedencia: string | null; imagem: string | null };

async function analisar(db: PoolClient, bruto: Buffer, sessao?: string): Promise<{ ia: boolean; motivo?: string; revisar?: boolean; suspeita?: boolean; externo?: boolean; codigo?: string; c2pa?: boolean }> {
  if (sessao ? await estaBloqueada(sessao, bruto) : await buscar(db, 'bloqueada', bruto)) return { ia: false, motivo: 'Esta imagem foi bloqueada após revisão.' };
  const { origem, codigo, c2pa } = await consultar(db, bruto);
  if (origem === 'credenciado') return { ia: true, codigo, c2pa };
  if (origem === 'parcial') return { ia: true, revisar: true, codigo };
  // C2PA válido de outro gerador não é credencial do framework, mas a declaração de IA vai para revisão
  const externo = await lerC2PA(bruto);
  if (externo.estado === 'valido' && externo.declaraIA) return { ia: true, revisar: true, externo: true };
  if ((await probIA(bruto)) >= Number(process.env.LIMIAR ?? 0.5))
    return { ia: false, revisar: true, suspeita: true }; // o escore nunca condena sozinho
  return { ia: false };
}

async function descrever(db: PoolClient, bruto: Buffer, a: Awaited<ReturnType<typeof analisar>>) {
  const original = await lerC2PA(bruto);
  let detalhe = original.estado === 'ausente' ? 'Sem Content Credentials'
    : `Content Credentials ${original.estado === 'valido' ? 'válidas' : 'inválidas'}${original.emissor ? ` (${original.emissor}, emissor ${original.confiavel ? 'confiável' : 'não reconhecido'})` : ''}`;
  // manifesto removido do arquivo: recupera do repositório pelo código do TrustMark
  if (original.estado === 'ausente' && a.codigo) {
    const r = await db.query('select 1 from gerador.midias where trustmark=$1 and manifesto_c2pa is not null', [a.codigo]);
    if (r.rowCount) detalhe = 'Content Credentials recuperadas pelo TrustMark';
  }
  if (a.suspeita) detalhe = 'Alerta: possível imagem de IA sem credenciais, em revisão humana';
  const situacao = a.suspeita || a.externo ? 'Credenciais não aceitas' : a.revisar ? 'Credenciais incompletas'
    : a.ia ? (a.c2pa ? 'Credenciais completas' : 'C2PA não válido, aceita por TrustMark e identificador visual') : 'Sem credenciais de IA';
  return { original, procedencia: `${situacao}. ${detalhe}` };
}

export async function avaliar(db: PoolClient, { rede, texto, img: url, sessao }: Publicacao): Promise<Avaliacao> {
  let a: Awaited<ReturnType<typeof analisar>> = { ia: false };
  let imagem: string | null = null, procedencia: string | null = null;
  if (url) {
    const bruto = abrir(url); // verifica antes de comprimir
    a = await analisar(db, bruto, sessao);
    if (a.motivo) {
      await registrar(db, 'imagem_recusada', { rede, motivo: a.motivo });
      return { publicar: false, motivo: a.motivo };
    }
    const d = await descrever(db, bruto, a);
    procedencia = d.procedencia;
    imagem = await comprimir(bruto);
    // só mantém a cadeia quando o manifesto de origem confere
    if (d.original.estado === 'valido') {
      const assinada = await reassinarC2PA(abrir(imagem), bruto, url.slice(5, url.indexOf(';')));
      imagem = `data:image/jpeg;base64,${assinada.toString('base64')}`;
    }
  }
  // 0: sem sinais de IA; 1: completas; 2: sem C2PA válido; 3: completas ou foto real, com tema sensível;
  // 4: sem C2PA com tema sensível; 5: insuficientes ou suspeita. Bloqueadas não recebem score.
  const tema = SENSIVEL.test(norm(texto));
  const score = a.revisar ? 5 : !a.ia ? (url && tema ? 3 : 0) : a.c2pa ? (tema ? 3 : 1) : (tema ? 4 : 2);
  await registrar(db, 'circulacao', { rede, ia: a.ia, risco: String(score), suspeita: Boolean(a.revisar) });
  return { publicar: true, ia: a.ia, score, alcance: alcanceDo(score), retido: score >= 3, procedencia, imagem };
}

/** Decisão do moderador. Em "remover", `img` é o arquivo original que a rede guardou. */
export async function revisar(db: PoolClient, rede: string, decisao: string, img: string | null, ia = false, sessao?: string) {
  if (decisao !== 'manter' && decisao !== 'remover') throw new Erro('Decisão inválida.');
  if (decisao === 'remover' && img && sessao) await bloquear(sessao, abrir(img));
  else if (decisao === 'remover' && img) {
    const bruto = abrir(img);
    await indexar(db, 'bloqueada', sha256(bruto), bruto);
    await db.query('insert into cofre(sha256,arquivo) values($1,$2) on conflict do nothing', [sha256(bruto), img]);
  }
  await registrar(db, 'revisao', { rede, decisao });
  return { score: ia ? 2 : 0, alcance: 100, hash: decisao === 'remover' && img ? await pdq(abrir(img)) : null }; // post mantido após revisão humana: alcance total
}
