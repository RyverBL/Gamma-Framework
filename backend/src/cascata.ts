/** Busca em cascata: PDQ (etapa 2), embedding SSCD (etapa 3) e verificação geométrica ORB (etapa 4). */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { InferenceSession, Tensor } from 'onnxruntime-node';
import { PoolClient } from 'pg';
import sharp from 'sharp';
import { pdq, variantesPdq } from './identificadores';

export type Tipo = 'gerada' | 'bloqueada';
const SIMILARIDADE_MINIMA = 0.35; // só seleciona candidatos; quem confirma é o ORB
const MINIMO_PONTOS = 15;
const MODELO = 'models/sscd.onnx';
const URL_MODELO = 'https://github.com/ItsPriyamSri/Project-SHIELD/releases/download/v2.0.0/sscd_disc_mixup.onnx';
const SHA_MODELO = '3bef306171fe2662cad363a92be84999735630a4880a6822696f105e04bcdac9';

// ---------- etapa 3: SSCD ----------
let sessao: Promise<InferenceSession> | undefined;
async function carregar() {
  if (!existsSync(MODELO)) {
    const r = await fetch(URL_MODELO);
    if (!r.ok) throw new Error(`Falha ao baixar o SSCD: ${r.status}`);
    const dados = Buffer.from(await r.arrayBuffer());
    if (createHash('sha256').update(dados).digest('hex') !== SHA_MODELO) throw new Error('Modelo SSCD com hash inesperado.');
    await mkdir('models', { recursive: true });
    await writeFile(MODELO, dados);
  }
  return InferenceSession.create(await readFile(MODELO));
}

export async function embedding(bruto: Buffer): Promise<number[]> {
  const s = await (sessao ??= carregar().catch((e) => { sessao = undefined; throw e; }));
  const rgb = await sharp(bruto).flatten().toColourspace('srgb').resize(320, 320, { fit: 'fill' }).raw().toBuffer();
  const media = [0.485, 0.456, 0.406], desvio = [0.229, 0.224, 0.225];
  const n = 320 * 320, entrada = new Float32Array(3 * n);
  for (let i = 0; i < n; i++)
    for (let c = 0; c < 3; c++) entrada[c * n + i] = (rgb[i * 3 + c] / 255 - media[c]) / desvio[c];
  const saida = await s.run({ input: new Tensor('float32', entrada, [1, 3, 320, 320]) });
  const v = Array.from(saida.embedding.data as Float32Array);
  const norma = Math.hypot(...v) || 1;
  return v.map((x) => x / norma);
}

// ---------- etapa 4: ORB ----------
let cvPronto: Promise<any> | undefined;
function opencv() {
  return (cvPronto ??= new Promise((resolve) => {
    // carregado só quando necessário; conforme a versão, o pacote exporta uma Promise ou o próprio módulo
    const m: any = require('@techstark/opencv-js');
    const pronto = (cv: any) => { delete cv.then; resolve(cv); }; // sem isso, o "then" do módulo trava a Promise
    if (m instanceof Promise) m.then(pronto);
    else if (m.Mat) pronto(m);
    else m.onRuntimeInitialized = () => pronto(m);
  }));
}

export interface Pontos { pontos: Buffer; descritores: Buffer }

export async function orb(bruto: Buffer): Promise<Pontos> {
  const cv = await opencv();
  const { data, info } = await sharp(bruto).flatten().resize(640, 640, { fit: 'inside', withoutEnlargement: true })
    .toColourspace('b-w').raw().toBuffer({ resolveWithObject: true });
  const img = cv.matFromArray(info.height, info.width, cv.CV_8UC1, data);
  const detector = new cv.ORB(1000), mascara = new cv.Mat(), kp = new cv.KeyPointVector(), desc = new cv.Mat();
  try {
    detector.detectAndCompute(img, mascara, kp, desc);
    const xy = new Float32Array(kp.size() * 2);
    for (let i = 0; i < kp.size(); i++) xy.set([kp.get(i).pt.x, kp.get(i).pt.y], i * 2);
    return { pontos: Buffer.from(xy.buffer), descritores: Buffer.from(desc.data) };
  } finally {
    [img, detector, mascara, kp, desc].forEach((o) => o.delete());
  }
}

/** Confirma que as duas imagens compartilham uma região, com a mesma transformação geométrica. */
export async function mesmaCena(a: Pontos, b: Pontos): Promise<boolean> {
  const cv = await opencv();
  const na = a.descritores.length / 32, nb = b.descritores.length / 32;
  if (na < MINIMO_PONTOS || nb < MINIMO_PONTOS) return false;
  const da = cv.matFromArray(na, 32, cv.CV_8UC1, a.descritores), db = cv.matFromArray(nb, 32, cv.CV_8UC1, b.descritores);
  const matcher = new cv.BFMatcher(cv.NORM_HAMMING, false), pares = new cv.DMatchVectorVector();
  try {
    matcher.knnMatch(da, db, pares, 2);
    const xy = (p: Buffer, i: number) => [p.readFloatLE(i * 8), p.readFloatLE(i * 8 + 4)];
    const origem: number[] = [], destino: number[] = [];
    for (let i = 0; i < pares.size(); i++) {
      const par = pares.get(i);
      if (par.size() === 2 && par.get(0).distance < 0.75 * par.get(1).distance) {
        origem.push(...xy(a.pontos, par.get(0).queryIdx));
        destino.push(...xy(b.pontos, par.get(0).trainIdx));
      }
      par.delete?.();
    }
    const bons = origem.length / 2;
    if (bons < MINIMO_PONTOS) return false;
    const o = cv.matFromArray(bons, 1, cv.CV_32FC2, origem), d = cv.matFromArray(bons, 1, cv.CV_32FC2, destino);
    const dentro = new cv.Mat();
    const h = cv.findHomography(o, d, cv.RANSAC, 5, dentro);
    const validos = h.empty() ? 0 : cv.countNonZero(dentro);
    [o, d, dentro, h].forEach((m) => m.delete());
    return validos >= MINIMO_PONTOS && validos / bons >= 0.4;
  } finally {
    [da, db, matcher, pares].forEach((m) => m.delete());
  }
}

// ---------- índice ----------
const bits = (hex: string) => BigInt('0x' + hex).toString(2).padStart(256, '0');

export async function indexar(db: PoolClient, tipo: Tipo, ref: string, bruto: Buffer) {
  const hash = await pdq(bruto);
  const { pontos, descritores } = await orb(bruto);
  await db.query('insert into gerador.indice(tipo,ref,pdq,emb,pontos,descritores) values($1,$2,$3,$4,$5,$6)',
    [tipo, ref, hash ? bits(hash) : null, JSON.stringify(await embedding(bruto)), pontos, descritores]);
}

/** Etapas caras só rodam quando as baratas falham, e nunca contra a base inteira. */
export async function buscar(db: PoolClient, tipo: Tipo, bruto: Buffer, tempos: Record<string, number> = {}): Promise<{ ref: string; etapa: 'pdq' | 'sscd+orb' } | null> {
  let inicio = performance.now();
  const marcar = (etapa: string) => { tempos[etapa] = performance.now() - inicio; inicio = performance.now(); };
  for (const hash of await variantesPdq(bruto)) {
    const { rows } = await db.query(
      'select ref, pdq <~> $2::bit(256) as distancia from gerador.indice where tipo=$1 and pdq is not null order by pdq <~> $2::bit(256) limit 1',
      [tipo, bits(hash)]);
    if (rows[0] && Number(rows[0].distancia) <= 31) { marcar('pdq'); return { ref: rows[0].ref, etapa: 'pdq' }; }
  }
  marcar('pdq');
  const { rows } = await db.query(
    'select ref,pontos,descritores, 1 - (emb <=> $2) as similaridade from gerador.indice where tipo=$1 and emb is not null order by emb <=> $2 limit 5',
    [tipo, JSON.stringify(await embedding(bruto))]);
  marcar('sscd');
  const candidatos = rows.filter((r) => Number(r.similaridade) >= SIMILARIDADE_MINIMA);
  if (!candidatos.length) return null;
  const consulta = await orb(bruto);
  let achado: { ref: string; etapa: 'sscd+orb' } | null = null;
  for (const c of candidatos) if (await mesmaCena(consulta, c)) { achado = { ref: c.ref, etapa: 'sscd+orb' }; break; }
  marcar('orb');
  return achado;
}
