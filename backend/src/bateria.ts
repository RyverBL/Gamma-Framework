/** Bateria de testes. Só lê o banco. Pastas: testes/sinteticas (baixadas do gerador), testes/externas, testes/reais. */
import { existsSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { sha256 } from './db';
import { classificar, transformacoes } from './testes';

const corte30 = (buf: Buffer, w: number, h: number) =>
  sharp(buf).extract({ left: 0, top: 0, width: Math.round(w * 0.7), height: Math.round(h * 0.7) }).jpeg().toBuffer();

async function main() {
  const linhas = ['grupo,arquivo,transformacao,etapa,decisao,registro_errado,total_ms'];
  const contagem: Record<string, { total: number; credenciada: number; revisao: number; publicada: number; errado: number }> = {};
  const porEtapa: Record<string, number[]> = {};
  let aquecido = false;
  for (const grupo of ['sinteticas', 'externas', 'reais']) {
    const pasta = `testes/${grupo}`;
    if (!existsSync(pasta)) continue;
    for (const arquivo of (await readdir(pasta)).filter((a) => /\.(jpe?g|png|webp)$/i.test(a))) {
      const original = await readFile(`${pasta}/${arquivo}`);
      const { width = 0, height = 0 } = await sharp(original).metadata();
      if (!aquecido) { await classificar(await corte30(original, width, height)); aquecido = true; } // carrega os modelos
      // fotos reais passam pelas mesmas transformações, para medir falso positivo
      for (const [nome, transformar] of Object.entries(transformacoes)) {
        const r = await classificar(await transformar(original, width, height));
        const errado = grupo === 'sinteticas' && r.ref !== undefined && r.ref !== sha256(original);
        const total = Object.values(r.tempos).reduce((a, b) => a + b, 0);
        linhas.push([grupo, `"${arquivo}"`, nome, r.etapa, r.decisao, errado ? 'sim' : '', total.toFixed(0)].join(','));
        const c = (contagem[`${grupo} | ${nome}`] ??= { total: 0, credenciada: 0, revisao: 0, publicada: 0, errado: 0 });
        c.total++;
        c[r.decisao === 'revisão' ? 'revisao' : (r.decisao as 'credenciada' | 'publicada')]++;
        if (errado) c.errado++;
        for (const [etapa, ms] of Object.entries(r.tempos)) (porEtapa[etapa] ??= []).push(ms);
        console.log(grupo, arquivo, nome, '->', r.etapa, r.decisao);
      }
    }
  }
  if (linhas.length === 1) return console.log('Nenhuma imagem encontrada em testes/.');
  await writeFile('testes/resultados.csv', '\ufeff' + linhas.join('\n'));
  console.table(contagem);
  console.table(Object.fromEntries(Object.entries(porEtapa).map(([e, v]) => [e, { execucoes: v.length, media_ms: Math.round(v.reduce((a, b) => a + b, 0) / v.length) }])));
  console.log('Falso negativo: sintética "publicada". Falso positivo: real "revisão" ou "credenciada". Detalhes em testes/resultados.csv');
}

main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
