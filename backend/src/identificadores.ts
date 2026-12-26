/** Os três identificadores: C2PA, TrustMark e PDQ (hash do Meta ThreatExchange). */
import { Builder, LocalSigner, Reader, Trustmark } from '@contentauth/c2pa-node';
import { PDQ } from 'pdq-wasm';
import { randomInt } from 'node:crypto';
import sharp from 'sharp';

const JPEG = 'image/jpeg';

// ---------- PDQ ----------
let pdqPronto: Promise<unknown> | undefined;
const QUALIDADE_MINIMA = 50; // a referência da Meta descarta hashes com qualidade 49 ou menor

/** Caixa sem as margens de cor quase uniforme. Cada lado é avaliado sozinho, então não depende da orientação. */
async function caixaUtil(bruto: Buffer) {
  const { data, info } = await sharp(bruto).flatten().toColourspace('b-w').raw().toBuffer({ resolveWithObject: true });
  let x0 = 0, y0 = 0, x1 = info.width - 1, y1 = info.height - 1;
  const lisa = (inicio: number, passo: number, total: number) => {
    let min = 255, max = 0;
    for (let k = 0; k < total; k++) {
      const v = data[inicio + k * passo];
      if (v < min) min = v;
      if (v > max) max = v;
    }
    return max - min <= 25;
  };
  for (let mudou = true; mudou && x1 - x0 > 32 && y1 - y0 > 32; ) {
    mudou = false;
    if (lisa(y0 * info.width + x0, 1, x1 - x0 + 1)) { y0++; mudou = true; }
    if (lisa(y1 * info.width + x0, 1, x1 - x0 + 1)) { y1--; mudou = true; }
    if (lisa(y0 * info.width + x0, info.width, y1 - y0 + 1)) { x0++; mudou = true; }
    if (lisa(y0 * info.width + x1, info.width, y1 - y0 + 1)) { x1--; mudou = true; }
  }
  const sobrou = x1 - x0 > 32 && y1 - y0 > 32; // imagem quase toda lisa fica sem recorte
  return sobrou ? { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 } : null;
}

async function pixels(bruto: Buffer, recortar: boolean) {
  const base = sharp(bruto).flatten().toColourspace('srgb');
  const caixa = recortar ? await caixaUtil(bruto) : null;
  return (caixa ? base.extract(caixa) : base).raw().toBuffer({ resolveWithObject: true });
}

/** Devolve '' quando a qualidade é baixa demais para uma comparação confiável. */
async function calcular(data: Buffer, width: number, height: number) {
  await (pdqPronto ??= PDQ.init());
  const r = PDQ.hash({ data: new Uint8Array(data), width, height, channels: 3 });
  return r.quality >= QUALIDADE_MINIMA ? PDQ.toHex(r.hash) : '';
}

/** Hash único, usado no registro e na lista de bloqueio. */
export async function pdq(bruto: Buffer): Promise<string> {
  const { data, info } = await pixels(bruto, true);
  return calcular(data, info.width, info.height);
}

/** Usado na consulta: 8 variantes dihedral da imagem recortada, mais a imagem sem recorte. */
export async function variantesPdq(bruto: Buffer): Promise<string[]> {
  const { data, info } = await pixels(bruto, true);
  const raw = { width: info.width, height: info.height, channels: 3 as const };
  const hashes: string[] = [];
  for (const espelhar of [false, true])
    for (const angulo of [0, 90, 180, 270]) {
      let s = sharp(data, { raw }).rotate(angulo);
      if (espelhar) s = s.flop();
      const v = await s.raw().toBuffer({ resolveWithObject: true });
      hashes.push(await calcular(v.data, v.info.width, v.info.height));
    }
  const inteira = await pixels(bruto, false);
  hashes.push(await calcular(inteira.data, inteira.info.width, inteira.info.height));
  return hashes.filter(Boolean);
}

/** Distância de até 31 bits, em 256, é o limite recomendado pela Meta. */
export function parecido(hashes: string[], alvo: string) {
  if (alvo.length !== 64) return false;
  return hashes.some((h) => {
    let diferentes = 0;
    for (let x = BigInt('0x' + h) ^ BigInt('0x' + alvo); x; x >>= 1n) diferentes += Number(x & 1n);
    return diferentes <= 31;
  });
}

// ---------- TrustMark (os modelos são baixados da Adobe no primeiro uso) ----------
let modelo: Promise<Trustmark> | undefined;
const trustmark = () =>
  (modelo ??= Trustmark.newTrustmark({ variant: 'Q', version: 'BCH_5', modelPath: './models' } as any)
    .catch((e) => { modelo = undefined; throw e; }));

export async function marcar(bruto: Buffer) {
  const codigo = Array.from({ length: 61 }, () => randomInt(2)).join('');
  const rgb = await (await trustmark()).encode(bruto, 0.95, codigo);
  const { width, height } = await sharp(bruto).metadata();
  const imagem = await sharp(rgb, { raw: { width: width!, height: height!, channels: 3 } }).jpeg({ quality: 95 }).toBuffer();
  return { imagem, codigo };
}

/**
 * Lê a imagem como chegou e, se preciso, girada em 90, 180 e 270 graus. O espelhamento dispensa leitura
 * própria, pois o modelo foi treinado com flip. Só vale um código que exista no registro.
 */
export async function lerMarca(bruto: Buffer, registrados: Set<string>): Promise<string | null> {
  if (!registrados.size) return null;
  const tm = await trustmark(); // falha ao carregar o modelo é erro, não "sem marca"
  for (const angulo of [0, 90, 180, 270]) {
    const imagem = angulo ? await sharp(bruto).rotate(angulo).png().toBuffer() : bruto;
    const codigo = await tm.decode(imagem).catch(() => null); // BCH não recuperou a carga
    if (codigo && registrados.has(codigo)) return codigo;
  }
  return null;
}

// ---------- C2PA ----------
const pem = (nome: string) => {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Defina ${nome} (rode certificado.sh).`);
  return Buffer.from(valor, 'base64');
};

export async function assinarC2PA(imagem: Buffer): Promise<Buffer> {
  const builder = await Builder.withJsonAsync({
    claim_generator_info: [{ name: 'simulacao_gamma', version: '1.0' }],
    assertions: [{
      label: 'c2pa.actions',
      data: { actions: [{ action: 'c2pa.created', digitalSourceType: 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia' }] },
    }],
  } as any);
  const signer = LocalSigner.newSigner(pem('C2PA_CERT'), pem('C2PA_KEY'), 'es256');
  const saida: { buffer: Buffer | null } = { buffer: null };
  builder.sign(signer, { buffer: imagem, mimeType: JPEG }, saida);
  return saida.buffer!;
}

/** true quando há manifesto e o conteúdo não foi alterado depois da assinatura. */
export async function c2paIntegro(bruto: Buffer): Promise<boolean> {
  try {
    const leitor = await Reader.fromAsset({ buffer: bruto, mimeType: JPEG });
    const estado = (leitor?.json() as any)?.validation_state;
    return estado === 'Valid' || estado === 'Trusted';
  } catch {
    return false;
  }
}