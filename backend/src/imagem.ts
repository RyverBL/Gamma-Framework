import sharp from 'sharp';
import { Erro } from './auth';

export function abrir(url: string): Buffer {
  if (url.length > 8_000_000 || !/^data:image\/(png|jpeg|gif|webp);base64,/.test(url))
    throw new Erro('Imagem inválida ou grande demais.');
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
}

export async function comprimir(bruto: Buffer) {
  const jpg = await sharp(bruto).rotate().flatten({ background: '#fff' })
    .resize(800, 800, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
  return `data:image/jpeg;base64,${jpg.toString('base64')}`;
}

export async function probIA(bruto: Buffer): Promise<number> {
  try {
    const form = new FormData();
    form.set('models', 'genai');
    form.set('api_user', process.env.SIGHTENGINE_USER!);
    form.set('api_secret', process.env.SIGHTENGINE_SECRET!);
    form.set('media', new Blob([new Uint8Array(bruto)]), 'imagem');
    const r = await fetch('https://api.sightengine.com/1.0/check.json', { method: 'POST', body: form, signal: AbortSignal.timeout(30_000) });
    const j: any = await r.json();
    if (j.status === 'success') return j.type.ai_generated;
  } catch (e) {
    console.error(e);
  }
  throw new Erro('Não foi possível analisar a imagem. Tente mais tarde.', 503);
}
