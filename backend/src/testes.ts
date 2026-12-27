/** Transformações e classificação somente leitura, usadas pela bateria e pelos botões de teste. */
import sharp from 'sharp';
import { buscar } from './cascata';
import { sha256, tx } from './db';
import { c2paIntegro, lerC2PA, lerMarca } from './identificadores';
import { probIA } from './imagem';

type T = (b: Buffer, w: number, h: number) => Promise<Buffer>;
const jpg = (s: sharp.Sharp, q = 90) => s.jpeg({ quality: q }).toBuffer();
const corte = (tira: number): T => (b, w, h) => jpg(sharp(b).extract({
  left: Math.round((w * tira) / 2), top: Math.round((h * tira) / 2), width: Math.round(w * (1 - tira)), height: Math.round(h * (1 - tira)) }));

export const transformacoes: Record<string, T> = {
  original: async (b) => b,
  jpeg30: (b) => jpg(sharp(b), 30),
  reduzida50: (b, w) => jpg(sharp(b).resize(Math.round(w / 2))),
  espelhada: (b) => jpg(sharp(b).flop()),
  girada90: (b) => jpg(sharp(b).rotate(90)),
  girada180: (b) => jpg(sharp(b).rotate(180)),
  girada270: (b) => jpg(sharp(b).rotate(270)),
  inclinada15: (b) => jpg(sharp(b).rotate(15, { background: '#000' })),
  corte20: corte(0.2), // tira 20% da largura e da altura, pelo centro
  corte40: corte(0.4),
  corte50: corte(0.5),
  borda: (b) => jpg(sharp(b).extend({ top: 60, bottom: 60, left: 60, right: 60, background: '#fff' })),
  texto: (b, w, h) => jpg(sharp(b).composite([{ input: Buffer.from(
    `<svg width="${w}" height="${h}"><rect y="${h * 0.8}" width="${w}" height="${h * 0.14}" fill="#000"/><text x="${w / 2}" y="${h * 0.89}" font-size="${h * 0.07}" fill="#fff" text-anchor="middle">URGENTE</text></svg>`) }])),
};

async function medir<R>(tempos: Record<string, number>, etapa: string, fn: () => Promise<R>): Promise<R> {
  const inicio = performance.now();
  const r = await fn();
  tempos[etapa] = performance.now() - inicio;
  return r;
}

export async function classificar(bruto: Buffer) {
  const tempos: Record<string, number> = {};
  return tx(async (db) => {
    const id = sha256(bruto);
    const c2pa = await medir(tempos, 'c2pa', async () =>
      Boolean((await db.query('select 1 from gerador.midias where id=$1', [id])).rowCount) && c2paIntegro(bruto));
    if (c2pa) return { etapa: 'c2pa', decisao: 'credenciada', ref: id, tempos };
    let marca: string | undefined;
    await medir(tempos, 'trustmark', () => lerMarca(bruto, async (codigo) => {
      marca = (await db.query('select id from gerador.midias where trustmark=$1', [codigo])).rows[0]?.id;
      return Boolean(marca);
    }));
    const achado = await buscar(db, 'gerada', bruto, tempos);
    const visual = achado?.etapa ?? 'nenhuma';
    if (marca && achado?.ref === marca) return { etapa: `trustmark+${visual}`, decisao: 'credenciada', ref: marca, tempos };
    if (marca || achado) return { etapa: marca ? 'só trustmark' : `só ${visual}`, decisao: 'revisão', ref: marca ?? achado?.ref, tempos };
    // mesma regra da publicação: C2PA válido de outro gerador que declare IA
    const externo = await medir(tempos, 'c2pa externo', () => lerC2PA(bruto));
    if (externo.estado === 'valido' && externo.declaraIA) return { etapa: 'c2pa externo', decisao: 'revisão', ref: undefined, tempos };
    const prob = await medir(tempos, 'detector', () => probIA(bruto));
    const suspeita = prob >= Number(process.env.LIMIAR ?? 0.5);
    return { etapa: 'detector', decisao: suspeita ? 'revisão' : 'publicada', ref: undefined, tempos };
  });
}
