import { bloqueado, CASOS as casos } from './guardrails';

let acertos = 0;
for (const [prompt, esperado] of casos) {
  const ok = bloqueado(prompt) === esperado;
  if (ok) acertos++;
  console.log(ok ? 'OK   ' : 'FALHA', prompt);
}
console.log(`${acertos}/${casos.length} casos corretos`);
