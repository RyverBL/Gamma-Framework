/** Os três identificadores: C2PA, TrustMark e PDQ (hash do Meta ThreatExchange). */
import { Builder, LocalSigner, Reader, Trustmark } from '@contentauth/c2pa-node';
import { PDQ } from 'pdq-wasm';
import { randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Context } from '@contentauth/c2pa-utilities';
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
export async function lerMarca(bruto: Buffer, existe: (codigo: string) => Promise<boolean>): Promise<string | null> {
  const tm = await trustmark(); // falha ao carregar o modelo é erro, não "sem marca"
  for (const angulo of [0, 90, 180, 270]) {
    const imagem = angulo ? await sharp(bruto).rotate(angulo).png().toBuffer() : bruto;
    const codigo = await tm.decode(imagem).catch(() => null); // BCH não recuperou a carga
    if (codigo && (await existe(codigo))) return codigo;
  }
  return null;
}

// ---------- C2PA ----------
const pem = (nome: string) => {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Defina ${nome} (rode certificado.sh).`);
  return Buffer.from(valor, 'base64');
};

const FONTE_IA = 'http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia';
export const ALG_MARCA = 'com.adobe.trustmark.Q';
const gerador = [{ name: 'simulacao_gamma', version: '1.0' }];

async function assinar(builder: Builder, imagem: Buffer): Promise<{ imagem: Buffer; manifesto: Buffer }> {
  // C2PA_TSA_URL (opcional) acrescenta carimbo de tempo de uma autoridade externa
  const signer = LocalSigner.newSigner(pem('C2PA_CERT'), pem('C2PA_KEY'), 'es256', process.env.C2PA_TSA_URL || undefined);
  const saida: { buffer: Buffer | null } = { buffer: null };
  const manifesto = builder.sign(signer, { buffer: imagem, mimeType: JPEG }, saida);
  return { imagem: saida.buffer!, manifesto };
}

/** Manifesto de criação, com o vínculo (soft binding) ao código do TrustMark. */
export async function assinarC2PA(imagem: Buffer, codigo: string) {
  const builder = await Builder.withJsonAsync({
    claim_generator_info: gerador,
    assertions: [
      { label: 'c2pa.actions', data: { actions: [
        { action: 'c2pa.created', digitalSourceType: FONTE_IA, softwareAgent: { name: 'flux-1-schnell' } },
        { action: 'c2pa.watermarked' },
      ] } },
      { label: 'c2pa.soft-binding', data: { alg: ALG_MARCA, blocks: [{ scope: {}, value: codigo }] } },
    ],
  } as any);
  return assinar(builder, imagem);
}

/** A plataforma assina a versão comprimida, mantendo o original como ingrediente (cadeia de edições). */
export async function reassinarC2PA(publicada: Buffer, original: Buffer, mimeOriginal: string): Promise<Buffer> {
  const builder = await Builder.withJsonAsync({ claim_generator_info: gerador } as any);
  builder.setIntent('edit');
  await builder.addIngredient(JSON.stringify({ title: 'upload', relationship: 'parentOf' }), { buffer: original, mimeType: mimeOriginal });
  builder.addAction(JSON.stringify({ action: 'c2pa.transcoded' }));
  builder.addAction(JSON.stringify({ action: 'c2pa.resized' }));
  return (await assinar(builder, publicada)).imagem;
}

export interface Proveniencia {
  estado: 'ausente' | 'valido' | 'invalido';
  confiavel?: boolean; // assinatura encadeada a uma âncora da lista de confiança
  declaraIA: boolean;
  emissor?: string;
}

/** Âncoras: a nossa autoridade de teste e, se houver, o arquivo PEM indicado em C2PA_LISTA_CONFIANCA. */
let contexto: Context | undefined;
function confianca() {
  if (contexto) return contexto;
  const cadeia = pem('C2PA_CERT').toString().match(/-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g) ?? [];
  const extra = process.env.C2PA_LISTA_CONFIANCA ? readFileSync(process.env.C2PA_LISTA_CONFIANCA, 'utf8') : '';
  return (contexto = new Context({ verify: { verifyTrust: true }, trust: { trustAnchors: [...cadeia.slice(1), extra].join('\n') } } as any));
}

/** Valida as credenciais de qualquer arquivo, inclusive de outros geradores. */
export async function lerC2PA(bruto: Buffer): Promise<Proveniencia> {
  const { format } = await sharp(bruto).metadata();
  let json: any;
  try {
    json = (await Reader.fromAsset({ buffer: bruto, mimeType: `image/${format}` }, confianca()))?.json();
  } catch {
    return { estado: 'invalido', declaraIA: false }; // há manifesto, mas não pôde ser lido
  }
  if (!json?.active_manifest) return { estado: 'ausente', declaraIA: false };
  const valido = json.validation_state === 'Valid' || json.validation_state === 'Trusted';
  return {
    estado: valido ? 'valido' : 'invalido',
    confiavel: json.validation_state === 'Trusted',
    declaraIA: JSON.stringify(json.manifests).includes('AlgorithmicMedia'),
    emissor: json.manifests[json.active_manifest]?.signature_info?.issuer,
  };
}

export const c2paIntegro = async (bruto: Buffer) => (await lerC2PA(bruto)).estado === 'valido';
