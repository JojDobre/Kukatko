/**
 * Zlúčenie variantov tej istej platformy. TMDB/JustWatch vedie ako samostatné platformy
 * napr. „Netflix Standard with Ads“, „HBO Max Amazon Channel“ alebo „Paramount Plus Premium“.
 * Pre používateľa je to stále Netflix, HBO Max, Paramount+ – a duplicity vytláčali zo zoznamu
 * skutočné služby (Apple TV, Peacock…). Čisté funkcie, dajú sa testovať.
 */
import type { Provider } from "./tmdb";

const SUFFIX = /\s+(amazon channel|apple tv channel|roku premium channel|standard with ads|basic with ads|free with ads|with ads|premium plus|premium|basic)\s*$/i;

/** Kľúč služby: „Disney+“ = „Disney Plus“, „Sky Showtime“ = „SkyShowtime“, „Max“ = „HBO Max“. */
export function serviceKey(name: string): { key: string; variant: boolean } {
  let n = name.trim(), variant = false;
  for (let i = 0; i < 3 && SUFFIX.test(n); i++) { n = n.replace(SUFFIX, ""); variant = true; }
  let key = n.toLowerCase().replace(/\+/g, "plus").replace(/[^a-z0-9]/g, "");
  if (key === "max") key = "hbomax";
  if (key === "appletvplus") key = "appletv";
  return { key, variant };
}

export type Alias = Map<number, { id: number; name: string; logo_path: string | null }>;

/** Z tabuľky platforiem: id variantu → hlavná platforma (tá bez prípony). */
export function buildAliases(rows: { id: number; name: string; logo_path: string | null }[]): Alias {
  // Hlavná = bez prípony (pri viacerých najnižšie id); ak sú všetky s príponou (Peacock Premium / Premium Plus), najkratší názov.
  const base = new Map<string, { id: number; name: string; logo_path: string | null }>();
  const score = (r: { id: number; name: string }) => { const v = serviceKey(r.name).variant; return [v ? 1 : 0, v ? r.name.length : 0, r.id]; };
  const better = (a: number[], b: number[]) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
  for (const r of rows) {
    const k = serviceKey(r.name).key;
    if (!k) continue;
    const cur = base.get(k);
    if (!cur || better(score(r), score(cur)) < 0) base.set(k, r);
  }
  const alias: Alias = new Map();
  for (const r of rows) {
    const b = base.get(serviceKey(r.name).key);
    if (b && b.id !== r.id) alias.set(r.id, b);
  }
  return alias;
}

/** Nahradí varianty hlavnou platformou a odstráni duplicity (poradie ostáva). */
export function canonList(list: Provider[], alias: Alias): Provider[] {
  const out: Provider[] = [];
  const seen = new Set<number>();
  const rank: Record<string, number> = { flatrate: 0, free: 1, ads: 2 };
  for (const p of list) {
    const b = alias.get(p.id);
    const q = b ? { ...p, id: b.id, name: b.name, logo_path: b.logo_path ?? p.logo_path } : p;
    if (seen.has(q.id)) {
      const i = out.findIndex((x) => x.id === q.id);
      if ((rank[q.type] ?? 9) < (rank[out[i].type] ?? 9)) out[i] = { ...out[i], type: q.type };
      continue;
    }
    seen.add(q.id);
    out.push(q);
  }
  return out;
}

export function canonProviders(providers: Record<string, Provider[]>, alias: Alias) {
  const res: Record<string, Provider[]> = {};
  for (const [r, list] of Object.entries(providers)) res[r] = canonList(list, alias);
  return { providers: res, provider_keys: Object.entries(res).flatMap(([r, list]) => list.map((p) => `${r}:${p.id}`)) };
}
