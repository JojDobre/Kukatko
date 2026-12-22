/** Série: veľké svety (lib/worlds.ts) a filmové kolekcie z TMDB. Tabuľku `sagas` stavia robot, web z nej číta. */
import { sql } from "./db";
import { cached, TTL } from "./cache";
import { slugify, todayISO } from "./format";
import { card, type Card, type Ctx } from "./queries";
import type { Kind } from "./tmdb";
import { WORLD_NAMES, WORLDS } from "./worlds";

export type SagaPart = { kind: Kind; tmdb_id: number; name: string; date: string | null; year: number | null; poster_path: string | null };
export type SagaRow = { id: string; world: boolean; name: string; slug: string; parts: SagaPart[]; keys: string[] };

export const partKey = (p: { kind: Kind; tmdb_id: number }) => `${p.kind}:${p.tmdb_id}`;
export { sagaPath } from "./sagaPath";

/** „Harry Potter Collection“, „Harry Potter (kolekcia)“ → „Harry Potter“. */
export function sagaName(s: string) {
  const out = s.replace(/[\s\-–:]*[([]?\s*(?:the\s+)?(?:collection|kolekcia|kolekce|kolekcja|gyűjtemény|filmreihe|reihe|sammlung|trilogy|serisi)\s*[)\]]?\s*$/i, "").trim();
  return out || s.trim();
}

/** Poradie podľa vydania. Bez dátumu ide na koniec svojho roka, úplne neznáme na koniec zoznamu. */
export function byRelease<T extends { date: string | null; year: number | null }>(parts: T[]): T[] {
  const k = (p: T) => p.date ?? (p.year ? `${p.year}-12-31` : "9999");
  return [...parts].sort((a, b) => k(a).localeCompare(k(b)));
}

/**
 * Svet, pod ktorý kolekcia z TMDB patrí (index, inak -1): väčšina jej dielov je v ňom a tvorí jeho podstatnú časť.
 * Takú kolekciu neukazujeme zvlášť. Diely, ktoré vo svete chýbajú (čerstvo ohlásené), sa doň doplnia.
 */
export function worldFor(keys: string[], worlds: Set<string>[]) {
  return worlds.findIndex((w) => {
    const both = keys.filter((k) => w.has(k)).length;
    return both * 2 > keys.length && both >= [...w].filter((k) => k.startsWith("movie:")).length * 0.4;
  });
}

type TitleBits = { kind: Kind; tmdb_id: number; name: string; date: string | null; year: number | null; poster_path: string | null; popularity: number; names: string };
type Col = { id: number; name: string; names?: Record<string, string>; parts?: { tmdb_id: number; name: string; release_date: string | null; poster_path: string | null }[] };

/** Prestaví tabuľku sérií z katalógu. Vráti ich počet. */
export async function buildSagas() {
  const wKeys = WORLDS.map((w) => w.parts.map(partKey));
  const cols = await sql<{ c: Col }[]>`SELECT DISTINCT ON (collection->>'id') collection AS c FROM titles
    WHERE collection IS NOT NULL AND jsonb_array_length(coalesce(collection->'parts', '[]')) >= 2 ORDER BY collection->>'id', synced_at DESC`;
  const ids = [...new Set([...WORLDS.flatMap((w) => w.parts.map((p) => p.tmdb_id)), ...cols.flatMap((x) => x.c.parts!.map((p) => p.tmdb_id))])];
  const rows = await sql<TitleBits[]>`SELECT kind, tmdb_id, original_name AS name, release_date::text AS date, year, poster_path, popularity, search_names AS names
    FROM titles WHERE kind IN ('tv', 'movie') AND tmdb_id = ANY(${ids}::int[])`;
  const by = new Map(rows.map((r) => [partKey(r), r]));
  const worldSets = wKeys.map((k) => new Set(k));

  const out: { id: string; world: boolean; name: string; names: Record<string, string>; parts: SagaPart[] }[] = [];
  WORLDS.forEach((w) => out.push({
    id: w.key, world: true, name: w.name, names: WORLD_NAMES[w.key] ?? {},
    parts: w.parts.map((p) => {
      const t = by.get(partKey(p));
      return { kind: p.kind, tmdb_id: p.tmdb_id, name: p.name, date: t?.date ?? null, year: t?.year ?? p.year, poster_path: t?.poster_path ?? null };
    }),
  }));
  for (const { c } of cols) {
    const parts: SagaPart[] = byRelease(c.parts!.map((p) => ({
      kind: "movie" as const, tmdb_id: p.tmdb_id, name: p.name, date: p.release_date, year: p.release_date ? Number(p.release_date.slice(0, 4)) : null, poster_path: p.poster_path,
    })));
    const wi = worldFor(parts.map(partKey), worldSets);
    if (wi >= 0) { out[wi].parts.push(...parts.filter((p) => !worldSets[wi].has(partKey(p)))); continue; }
    out.push({ id: String(c.id), world: false, name: sagaName(c.name), parts,
      names: Object.fromEntries(Object.entries(c.names ?? {}).filter(([, v]) => v).map(([l, v]) => [l, sagaName(v)])) });
  }
  const data = out.map((s) => {
    const have = s.parts.map((p) => by.get(partKey(p))).filter((x): x is TitleBits => !!x);
    return {
      id: s.id, world: s.world, name: s.name, names: s.names, slug: slugify(s.name), parts: s.parts, keys: s.parts.map(partKey),
      search: [s.name, ...Object.values(s.names), ...s.parts.map((p) => p.name), ...have.map((t) => t.names)].join(" ").toLowerCase(),
      popularity: have.reduce((m, t) => Math.max(m, t.popularity), 0),
    };
  });
  await sql.begin(async (tx) => {
    await tx`DELETE FROM sagas WHERE id <> ALL(${data.map((x) => x.id)}::text[])`;
    for (let i = 0; i < data.length; i += 200) {
      await tx`INSERT INTO sagas (id, world, name, names, slug, parts, keys, search, popularity)
        SELECT x.id, x.world, x.name, x.names, x.slug, x.parts, ARRAY(SELECT jsonb_array_elements_text(x.keys)), x.search, x.popularity
        FROM jsonb_to_recordset(${sql.json(data.slice(i, i + 200) as never)}) AS x(id text, world boolean, name text, names jsonb, slug text, parts jsonb, keys jsonb, search text, popularity real)
        ON CONFLICT (id) DO UPDATE SET world = EXCLUDED.world, name = EXCLUDED.name, names = EXCLUDED.names, slug = EXCLUDED.slug, parts = EXCLUDED.parts,
          keys = EXCLUDED.keys, search = EXCLUDED.search, popularity = EXCLUDED.popularity, updated_at = now()`;
    }
  });
  return data.length;
}

/** Diely sérií, ktoré ešte nie sú v katalógu (už vydané, najprv veľké svety a populárne série). */
export async function missingParts(limit: number) {
  return sql<{ kind: Kind; tmdb_id: number }[]>`
    SELECT x.kind, x.tmdb_id FROM (
      SELECT DISTINCT ON (p->>'kind', p->>'tmdb_id') p->>'kind' AS kind, (p->>'tmdb_id')::int AS tmdb_id, s.world, s.popularity
      FROM sagas s, jsonb_array_elements(s.parts) p
      ORDER BY p->>'kind', p->>'tmdb_id', s.world DESC, s.popularity DESC
    ) x WHERE NOT EXISTS (SELECT 1 FROM titles t WHERE t.kind = x.kind AND t.tmdb_id = x.tmdb_id)
    ORDER BY x.world DESC, x.popularity DESC LIMIT ${limit}`;
}

const cols = (lang: string) => sql`s.id, s.world, coalesce(s.names->>${lang}, s.name) AS name, s.slug, s.parts, s.keys`;

export const SAGA_PAGE = 24;
export type SagaTile = { id: string; world: boolean; name: string; slug: string; n: number; posters: string[]; keys: string[] };
const tile = (r: SagaRow): SagaTile => ({
  id: r.id, world: r.world, name: r.name, slug: r.slug, n: r.parts.length, keys: r.keys,
  posters: r.parts.map((p) => p.poster_path).filter((x): x is string => !!x).slice(0, 3),
});

export function sagaWorlds(lang: string) {
  return cached(`sagas:w:${lang}`, TTL, async () => (await sql<SagaRow[]>`SELECT ${cols(lang)} FROM sagas s WHERE s.world ORDER BY s.popularity DESC, s.name`).map(tile));
}

export async function sagaSearch(lang: string, o: { q: string; page: number }) {
  const like = `%${o.q.toLowerCase().replace(/[\\%_]/g, "\\$&")}%`;
  const cond = o.q ? sql`s.search LIKE ${like}` : sql`NOT s.world`;
  const run = async () => {
    const [rows, [{ count }]] = await Promise.all([
      sql<SagaRow[]>`SELECT ${cols(lang)} FROM sagas s WHERE ${cond}
        ORDER BY ${o.q ? sql`(lower(coalesce(s.names->>${lang}, s.name)) LIKE ${like}) DESC, s.world DESC,` : sql``} s.popularity DESC, s.id LIMIT ${SAGA_PAGE} OFFSET ${(o.page - 1) * SAGA_PAGE}`,
      sql<{ count: number }[]>`SELECT count(*)::int AS count FROM sagas s WHERE ${cond}`,
    ]);
    return { rows: rows.map(tile), total: count };
  };
  return o.q ? run() : cached(`sagas:${lang}:${o.page}`, TTL, run);
}

/** Čo z titulov zariadenie videlo: "movie:11" → {w, a}. Film 1/1, seriál pozreté/vydané epizódy. */
export type Progress = Record<string, { w: number; a: number }>;
export async function seenProgress(deviceId: string | null): Promise<Progress> {
  if (!deviceId) return {};
  const rows = await sql<{ k: string; w: number; a: number }[]>`
    SELECT t.kind || ':' || t.tmdb_id AS k, w.n AS w,
      CASE WHEN t.kind = 'movie' THEN 1 ELSE (SELECT count(*)::int FROM episodes e WHERE e.title_id = t.id AND e.season > 0 AND e.air_date <= ${todayISO()}) END AS a
    FROM (SELECT title_id, count(*)::int AS n FROM watched WHERE device_id = ${deviceId} GROUP BY 1) w JOIN titles t ON t.id = w.title_id`;
  return Object.fromEntries(rows.map((r) => [r.k, { w: r.w, a: r.a }]));
}
export const isDone = (p?: { w: number; a: number }) => !!p && p.w > 0 && p.w >= p.a;
export const doneCount = (keys: string[], prog: Progress) => keys.filter((k) => isDone(prog[k])).length;

/** Rozpozerané série: aspoň jeden diel videný, zoradené od najbližších k dokončeniu. */
export async function sagasStarted(lang: string, prog: Progress, limit = 12) {
  const done = Object.keys(prog);
  if (!done.length) return [];
  const rows = await sql<SagaRow[]>`SELECT ${cols(lang)} FROM sagas s WHERE s.keys && ${done}::text[]`;
  const today = todayISO();
  return rows.map((r) => {
    const released = r.parts.filter((p) => p.date ? p.date <= today : (p.year ?? 9999) < Number(today.slice(0, 4)));
    return { ...tile(r), done: doneCount(r.keys, prog), released: Math.max(1, released.length) };
  }).filter((r) => r.done > 0 || r.keys.some((k) => prog[k]))
    .sort((a, b) => Number(a.done >= a.released) - Number(b.done >= b.released) || b.done / b.released - a.done / a.released || b.done - a.done)
    .slice(0, limit);
}

export async function getSaga(slug: string, lang: string): Promise<SagaRow | null> {
  // Číslo na začiatku = kolekcia z TMDB. Kľúče svetov číslom nezačínajú.
  const id = /^\d+(?=-|$)/.exec(slug)?.[0] ?? slug;
  const [r] = await sql<SagaRow[]>`SELECT ${cols(lang)} FROM sagas s WHERE s.id = ${id}`;
  return r ?? null;
}

/** Karty dielov, ktoré sú v katalógu, podľa kľúča. */
export async function sagaCards(c: Ctx, parts: SagaPart[]): Promise<Record<string, Card>> {
  const ids = parts.map((p) => p.tmdb_id);
  const rows = await cached(`sagac:${c.lang}:${c.region}:${ids}`, TTL, () => sql<Card[]>`SELECT ${card(c)} FROM titles t WHERE t.kind IN ('tv', 'movie') AND t.tmdb_id = ANY(${ids}::int[])`);
  const want = new Set(parts.map(partKey));
  return Object.fromEntries(rows.filter((r) => want.has(partKey(r))).map((r) => [partKey(r), r]));
}

/** Séria, do ktorej titul patrí (veľký svet má prednosť), a jeho poradie podľa vydania. */
export async function sagaOf(t: { kind: Kind; tmdb_id: number }, lang: string) {
  const k = partKey(t);
  const [r] = await sql<SagaRow[]>`SELECT ${cols(lang)} FROM sagas s WHERE s.keys @> ARRAY[${k}]::text[] ORDER BY s.world DESC, cardinality(s.keys) LIMIT 1`;
  if (!r) return null;
  const order = byRelease(r.parts);
  const i = order.findIndex((p) => partKey(p) === k);
  return { id: r.id, world: r.world, slug: r.slug, name: r.name, n: i + 1, total: order.length, posters: tile(r).posters };
}

export function sitemapSagas() {
  return sql<{ id: string; world: boolean; slug: string }[]>`SELECT id, world, slug FROM sagas ORDER BY popularity DESC LIMIT 5000`;
}
