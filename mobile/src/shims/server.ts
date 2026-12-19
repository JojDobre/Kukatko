/** Serverové moduly v appke neexistujú. Ak ich niečo zavolá, je to chyba v rozdelení obrazovky. */
const fail = (): never => { throw new Error("Serverový kód sa v appke nedá spustiť"); };
export const sql = new Proxy(fail, { get: () => fail, apply: fail });
export const cookies = fail;
export const headers = fail;
export default fail;
