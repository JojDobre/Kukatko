/**
 * Pamäťová cache pre dopyty, ktoré sú rovnaké pre všetkých návštevníkov
 * (rebríčky, katalóg, zoznam platforiem, najlepšie hodnotené…).
 * Platí v rámci jedného procesu webu, čo pri jednom VPS stačí.
 *
 * „Stale-while-revalidate“: po uplynutí `ttlSec` sa uložená hodnota ešte až STALE_SEC vráti
 * okamžite a nová sa načíta na pozadí. Návštevník tak na pomalý dopyt čaká len úplne prvýkrát
 * (a tomu predchádza zahriatie po štarte servera, pozri instrumentation.ts).
 */
type Entry = { exp: number; staleUntil: number; p: Promise<unknown>; refreshing?: boolean };
declare global {
  // eslint-disable-next-line no-var
  var __seenoCache: Map<string, Entry> | undefined;
}
// Globálne: Next.js balí stránky webu a API pre appku zvlášť, bez toho by mal každý vlastnú (studenú) pamäť.
const store = (globalThis.__seenoCache ??= new Map<string, Entry>());
const MAX = 5000;
const STALE_SEC = Number(process.env.CACHE_STALE ?? 6 * 3600);
const off = () => process.env.CACHE_TTL === "0";

export function cached<T>(key: string, ttlSec: number, fn: () => Promise<T>, now = Date.now()): Promise<T> {
  if (off()) return fn();
  const hit = store.get(key);
  if (hit && hit.exp > now) return hit.p as Promise<T>;
  if (hit && hit.staleUntil > now) {
    if (!hit.refreshing) {
      hit.refreshing = true;
      // Novú hodnotu uložíme až keď je hotová; pri chybe ostane stará.
      fn().then((v) => {
        store.set(key, { exp: Date.now() + ttlSec * 1000, staleUntil: Date.now() + (ttlSec + STALE_SEC) * 1000, p: Promise.resolve(v) });
      }, () => { hit.refreshing = false; });
    }
    return hit.p as Promise<T>;
  }
  const p = fn().catch((e) => { store.delete(key); throw e; });
  store.set(key, { exp: now + ttlSec * 1000, staleUntil: now + (ttlSec + STALE_SEC) * 1000, p });
  if (store.size > MAX) {
    for (const [k, v] of store) { if (v.staleUntil <= now || store.size > MAX) store.delete(k); if (store.size <= MAX * 0.8) break; }
  }
  return p;
}

/** Predvolená dĺžka platnosti v sekundách (dáta sa menia raz za hodinu až deň). */
export const TTL = Number(process.env.CACHE_TTL ?? 300);

export function clearCache() { store.clear(); }
