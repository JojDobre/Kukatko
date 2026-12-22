/** Náhodný výber podľa hlasov: každý hlas pridá titulu dve šance navyše. `not` = nezopakovať predošlý tip. */
export function pickWeighted<T extends { id: number; votes: number }>(pool: T[], not?: number, rnd: () => number = Math.random): T {
  const list = pool.length > 1 ? pool.filter((x) => x.id !== not) : pool;
  const w = list.map((x) => 1 + 2 * x.votes);
  let r = rnd() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) if ((r -= w[i]) < 0) return list[i];
  return list[list.length - 1];
}
