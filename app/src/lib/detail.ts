/** Dopyty pre nové stránky detailu (titul, epizóda, podobné). */
import { sql } from "./db";
import { cached, TTL } from "./cache";
import { card, type Card, type Ctx, type TitleFull } from "./queries";
import type { Kind } from "./tmdb";

/** Počty hodnotení 1–10 (index 0 = hodnotenie 1). */
export async function ratingHistogram(titleId: number, season = 0, episode = 0): Promise<number[]> {
  const rows = season
    ? await sql<{ v: number; n: number }[]>`SELECT value AS v, count(*)::int AS n FROM episode_ratings
        WHERE title_id = ${titleId} AND season = ${season} AND episode = ${episode} GROUP BY 1`
    : await sql<{ v: number; n: number }[]>`SELECT value AS v, count(*)::int AS n FROM ratings WHERE title_id = ${titleId} GROUP BY 1`;
  const out = Array<number>(10).fill(0);
  for (const r of rows) if (r.v >= 1 && r.v <= 10) out[r.v - 1] = r.n;
  return out;
}

export async function isFavorite(deviceId: string | null, titleId: number) {
  if (!deviceId) return false;
  const r = await sql`SELECT 1 FROM favorites WHERE device_id = ${deviceId} AND title_id = ${titleId}`;
  return r.length > 0;
}

/** Pozreté epizódy seriálu (z vydaných). Pri filme: či je pozretý. */
export async function watchedState(deviceId: string | null, t: { id: number; kind: Kind }, today: string) {
  if (!deviceId) return { watched: 0, aired: 0 };
  const [r] = t.kind === "movie"
    ? await sql<{ watched: number; aired: number }[]>`SELECT count(*)::int AS watched, 1 AS aired FROM watched
        WHERE device_id = ${deviceId} AND title_id = ${t.id} AND season = 0`
    : await sql<{ watched: number; aired: number }[]>`SELECT
        count(w.device_id)::int AS watched, count(*)::int AS aired
        FROM episodes e LEFT JOIN watched w ON w.device_id = ${deviceId} AND w.title_id = e.title_id AND w.season = e.season AND w.episode = e.episode
        WHERE e.title_id = ${t.id} AND e.season > 0 AND e.air_date <= ${today}`;
  return r ?? { watched: 0, aired: 0 };
}

export type Part = { tmdb_id: number; name: string; release_date: string | null; poster_path: string | null; card: Card | null; current: boolean };

/** Diely filmovej série; tie, ktoré máme v katalógu, aj s kartou (platformy, skóre). */
export async function collectionParts(t: TitleFull, c: Ctx): Promise<{ name: string; parts: Part[] } | null> {
  const col = t.collection;
  if (!col?.parts || col.parts.length < 2) return null;
  const ids = col.parts.map((p) => p.tmdb_id);
  const cards = await cached(`col:${c.lang}:${c.region}:${ids}`, TTL, () => sql<Card[]>`SELECT ${card(c)} FROM titles t WHERE t.kind = 'movie' AND t.tmdb_id = ANY(${ids}::int[])`);
  const by = new Map(cards.map((x) => [x.tmdb_id, x]));
  return {
    name: col.name,
    parts: col.parts.map((p) => ({ ...p, card: by.get(p.tmdb_id) ?? null, current: p.tmdb_id === t.tmdb_id })),
  };
}

/** Ďalšie tituly od rovnakých tvorcov (tvorca seriálu / režisér filmu). */
export function sameCreators(t: TitleFull, c: Ctx, limit = 8) {
  if (!t.creators.length) return Promise.resolve([] as (Card & { by: string })[]);
  return cached(`same:${c.lang}:${c.region}:${t.id}:${limit}`, TTL, () => sql<(Card & { by: string })[]>`SELECT ${card(c)},
      (SELECT x FROM unnest(t.creators) x WHERE x = ANY(${t.creators}::text[]) LIMIT 1) AS by
    FROM titles t WHERE t.id <> ${t.id} AND t.creators && ${t.creators}::text[]
    ORDER BY (${c.region} = ANY(t.regions)) DESC, t.popularity DESC LIMIT ${limit}`);
}

/** „Kde ich ešte poznáš“: pre prvých hercov ďalšie tituly z katalógu, v ktorých hrali. */
export async function castElsewhere(t: TitleFull, c: Ctx, people = 4, per = 4) {
  const top = t.cast.slice(0, people);
  if (!top.length) return [];
  // Pre každého herca zvlášť cez GIN index na "cast" (@>), nie prechodom celej tabuľky.
  const rows = await cached(`else:${c.lang}:${c.region}:${t.id}:${people}:${per}`, TTL, () => sql<(Card & { pid: number; character: string | null })[]>`
    SELECT x.* FROM unnest(${top.map((p) => p.id)}::int[]) AS p(pid), LATERAL (
      SELECT ${card(c)}, p.pid,
        (SELECT cc->>'character' FROM jsonb_array_elements(t."cast") cc WHERE (cc->>'id')::int = p.pid LIMIT 1) AS character
      FROM titles t
      WHERE t.id <> ${t.id} AND t."cast" @> jsonb_build_array(jsonb_build_object('id', p.pid))
      ORDER BY (${c.region} = ANY(t.regions)) DESC, t.popularity DESC LIMIT ${per}
    ) x`);
  return top
    .map((p) => ({ person: p, titles: rows.filter((r) => r.pid === p.id) }))
    .filter((x) => x.titles.length > 0);
}

/**
 * Žánre seriálov a filmov majú v TMDB čiastočne iné id. Na hľadanie podobných
 * naprieč druhmi doplníme ekvivalenty (Sci-fi a fantasy ↔ Sci-fi, Fantasy…).
 */
const EQUIV: Record<number, number[]> = {
  10759: [28, 12], 28: [10759], 12: [10759],
  10765: [878, 14], 878: [10765], 14: [10765],
  10768: [10752], 10752: [10768],
  10762: [10751], 10751: [10762],
};
export function genreEquivalents(ids: number[]) {
  return [...new Set(ids.flatMap((g) => [g, ...(EQUIV[g] ?? [])]))];
}

export type SimilarCard = Card & { shared: number[] };
export type SimilarFilter = "all" | Kind | "mine";

/**
 * Podobné tituly: najprv odporúčania z TMDB, potom podľa počtu spoločných žánrov a skóre.
 * `kind` = len seriály / filmy; `providers` = len na týchto platformách.
 */
export function similarTo(t: TitleFull, c: Ctx, o: { limit?: number; kind?: Kind | "all"; providers?: number[]; exclude?: number[] } = {}) {
  const g = genreEquivalents(t.genre_ids);
  const recs = t.recs ?? [];
  const kind = o.kind ?? t.kind;
  const provs = o.providers ?? [];
  return cached(`sim:${c.lang}:${c.region}:${t.id}:${kind}:${provs}:${o.exclude ?? ""}:${o.limit ?? 6}`, TTL, () => sql<SimilarCard[]>`SELECT ${card(c)},
      ARRAY(SELECT unnest(t.genre_ids) INTERSECT SELECT unnest(${g}::int[])) AS shared
    FROM titles t
    WHERE t.id <> ${t.id} AND t.regions @> ARRAY[${c.region}]::text[]
      ${kind === "all" ? sql`` : sql`AND t.kind = ${kind}`}
      AND (t.genre_ids && ${g}::int[] OR (t.kind = ${t.kind} AND t.tmdb_id = ANY(${recs}::int[])))
      ${provs.length ? sql`AND t.provider_keys && ${provs.map((p) => `${c.region}:${p}`)}::text[]` : sql``}
      ${o.exclude?.length ? sql`AND t.id <> ALL(${o.exclude}::int[])` : sql``}
    ORDER BY (t.kind = ${t.kind} AND t.tmdb_id = ANY(${recs}::int[])) DESC,
      cardinality(ARRAY(SELECT unnest(t.genre_ids) INTERSECT SELECT unnest(${g}::int[]))) DESC,
      t.score DESC NULLS LAST, t.popularity DESC
    LIMIT ${o.limit ?? 6}`);
}

/** Karty detailu titulu (?tab=…). */
export type DetailTab = "overview" | "episodes" | "cast" | "reviews" | "related";
export const TABS: DetailTab[] = ["overview", "episodes", "cast", "reviews", "related"];
export const isTab = (s: unknown): s is DetailTab => typeof s === "string" && (TABS as string[]).includes(s);
