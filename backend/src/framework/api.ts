/** API HTTP do framework, para redes sociais que rodam fora deste servidor. */
import { Router } from 'express';
import { Erro, igual } from '../auth';
import { tx } from '../db';
import { avaliar, revisar } from './regras';

/** FRAMEWORK_CHAVES="nome-da-rede:chave,outra:chave" */
function identificar(chave = '') {
  for (const par of (process.env.FRAMEWORK_CHAVES ?? '').split(',')) {
    const [rede, segredo] = par.trim().split(':');
    if (segredo && igual(chave, segredo)) return rede;
  }
  throw new Erro('Chave de API inválida.', 401);
}

export const framework = Router();

framework.post('/avaliar', async (req, res) => {
  const rede = identificar(req.header('x-api-key'));
  const texto = String(req.body?.texto ?? '').slice(0, 2000);
  const img = req.body?.img ? String(req.body.img) : null;
  res.json(await tx((db) => avaliar(db, { rede, texto, img })));
});

framework.post('/revisar', async (req, res) => {
  const rede = identificar(req.header('x-api-key'));
  const img = req.body?.img ? String(req.body.img) : null;
  res.json(await tx((db) => revisar(db, rede, String(req.body?.decisao), img, Boolean(req.body?.ia))));
});
