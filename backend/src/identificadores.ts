/** Os três identificadores: C2PA, TrustMark e PDQ (hash do Meta ThreatExchange). */
import { Builder, LocalSigner, Reader, Trustmark } from '@contentauth/c2pa-node';
import { PDQ } from 'pdq-wasm';
import { randomInt } from 'node:crypto';
import sharp from 'sharp';

const JPEG = 'image/jpeg';

// ---------- PDQ ----------
let pdqPronto: Promise<unknown> | undefined;
export async function pdq(bruto: Buffer): Promise<string> {
  await (pdqPronto ??= PDQ.init());
  const { data, info } = await sharp(bruto).flatten().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  return PDQ.toHex(PDQ.hash({ data: new Uint8Array(data), width: info.width, height: info.height, channels: 3 }).hash);
}

/** Distância de até 31 bits, em 256, é o limite recomendado pela Meta. */
export function parecido(a: string, b: string) {
  if (a.length !== 64 || b.length !== 64) return false;
  let diferentes = 0;
  for (let x = BigInt('0x' + a) ^ BigInt('0x' + b); x; x >>= 1n) diferentes += Number(x & 1n);
  return diferentes <= 31;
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

export async function lerMarca(bruto: Buffer): Promise<string | null> {
  const tm = await trustmark(); // falha ao carregar o modelo é erro, não "sem marca"
  return tm.decode(bruto).catch(() => null);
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
