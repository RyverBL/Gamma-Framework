import { NextFunction, Request, Response } from 'express';

/** Limite em memória: até `max` tentativas a cada 15 minutos por origem e nome. Zera se a API reiniciar. */
export function limitar(max: number) {
  const tentativas = new Map<string, { total: number; ate: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const agora = Date.now();
    if (tentativas.size > 10_000) tentativas.clear();
    const chave = `${req.ip}|${req.path === '/login' ? String(req.body?.nome) : ''}`;
    let t = tentativas.get(chave);
    if (!t || t.ate < agora) tentativas.set(chave, (t = { total: 0, ate: agora + 15 * 60_000 }));
    if (++t.total > max) return res.status(429).json({ detail: 'Muitas tentativas. Aguarde 15 minutos.' });
    next();
  };
}
