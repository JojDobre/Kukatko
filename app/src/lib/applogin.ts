/**
 * Prihlásenie Googlom v natívnej appke. Appka nemá cookies webu, preto:
 * 1. appka si vypýta jednorazový kľúč (viazaný na jej zariadenie) a otvorí prehliadač,
 * 2. po návrate z Google server presmeruje späť do appky (seeno://login?code=…),
 * 3. appka kód vymení za id zariadenia, ku ktorému patrí účet.
 * Kľúče žijú len pár minút v pamäti servera.
 */
const TTL = 10 * 60_000;
type Item = { at: number; dev: string; kid?: string; bid?: string };
const g = globalThis as unknown as { __appLogin?: Map<string, Item> };
const store = (g.__appLogin ??= new Map());

const sweep = () => { const now = Date.now(); for (const [k, v] of store) if (now - v.at > TTL) store.delete(k); };
const token = () => Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString("base64url");

/** Krok 1: kľúč pre zariadenie appky. */
export function appLoginStart(dev: string) {
  sweep();
  const k = token();
  store.set(`s:${k}`, { at: Date.now(), dev });
  return k;
}

/** Zariadenie appky podľa kľúča z kroku 1 (kľúč sa spotrebuje). */
export function appLoginDevice(k: string) {
  const it = store.get(`s:${k}`);
  store.delete(`s:${k}`);
  return it && Date.now() - it.at < TTL ? it.dev : null;
}

/** Krok 2: výsledok prihlásenia pre appku, vráti kód do presmerovania. */
export function appLoginDone(dev: string, kid: string, bid: string) {
  const c = token();
  store.set(`c:${c}`, { at: Date.now(), dev, kid, bid });
  return c;
}

/** Krok 3: appka vymení kód. Musí ho použiť to isté zariadenie, ktoré prihlásenie začalo. */
export function appLoginClaim(c: string, dev: string) {
  const it = store.get(`c:${c}`);
  if (!it || Date.now() - it.at > TTL || it.dev !== dev) return null;
  store.delete(`c:${c}`);
  return { kid: it.kid!, bid: it.bid! };
}

/** Adresa, cez ktorú sa prehliadač vráti do appky (intent filter v AndroidManifest). */
export const APP_RETURN = process.env.APP_SCHEME ?? "seeno";
