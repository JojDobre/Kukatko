import { sql } from "./db";
import { cached, TTL } from "./cache";
import { addDaysISO, todayISO } from "./format";
import type { Lang } from "./locales";
import type { Collection, CrewMember, Ep, ExtReview, Kind, Provider, Texts, Video } from "./tmdb";

export type Ctx = { lang: Lang; region: string };

export type Card = {
  id: number; kind: Kind; tmdb_id: number; name: string; slug: string; overview: string | null;
  poster_path: string | null; backdrop_path: string | null; year: number | null; genre_ids: number[]; seasons: number | null; status: string | null;
  providers: Provider[]; next_ep: Ep | null; next_ep_name: string | null; next_air_date: string | null;
  tmdb_rating: number | null; tmdb_votes: number; imdb_rating: number | null; rt_rating: number | null;
  user_avg: number | null; user_count: number; score: number | null;
};

export type TitleFull = {
  id: number; kind: Kind; tmdb_id: number; original_name: string; original_language: string | null;
  i18n: Partial<Record<Lang, Texts>>; poster_path: string | null; backdrop_path: string | null; release_date: string | null;
  year: number | null; status: string | null; genre_ids: number[]; seasons: number | null; episodes: number | null; runtime: number | null;
  creators: string[]; cast: { id: number; name: string; character: string | null; profile_path: string | null }[];
  providers: Record<string, Provider[]>; watch_links: Record<string, string>; trailers: Partial<Record<Lang, string>>;
  next_ep: Ep | null; next_air_date: string | null; last_ep: Ep | null; tmdb_rating: number | null; tmdb_votes: number;
  imdb_id: string | null; imdb_rating: number | null; rt_rating: number | null; user_avg: number | null; user_count: number;
  score: number | null; seasons_synced_at: Date | null;
  crew: CrewMember[]; videos: Video[]; collection: (Collection & { parts_at?: string }) | { id: number; name: string; parts?: undefined } | null;
  ext_reviews: ExtReview[]; recs: number[]; popularity: number; rarity: string | null;
};

/** Texty titulu v jazyku (s náhradou angličtinou a originálom). */
export function texts(t: Pick<TitleFull, "i18n" | "original_name">, lang: Lang): Texts {
  return t.i18n[lang] ?? t.i18n.en ?? Object.values(t.i18n)[0] ?? { name: t.original_name, overview: null, tagline: null, slug: "titul" };
}

/** Stĺpce pre karty v mriežke, už preložené a s platformami pre región. */
export const card = (c: Ctx) => sql`t.id, t.kind, t.tmdb_id,
  coalesce(t.i18n->${c.lang}->>'name', t.i18n->'en'->>'name', t.original_name) AS name,
  coalesce(t.i18n->${c.lang}->>'slug', t.i18n->'en'->>'slug', 'titul') AS slug,
  coalesce(t.i18n->${c.lang}->>'overview', t.i18n->'en'->>'overview') AS overview,
  t.poster_path, t.backdrop_path, t.year, t.genre_ids, t.seasons, t.status, coalesce(t.providers->${c.region}, '[]'::jsonb) AS providers,
  t.next_ep, t.next_air_date, t.tmdb_rating, t.tmdb_votes, t.imdb_rating, t.rt_rating, t.user_avg, t.user_count, t.score,
  (SELECT e.names->>${c.lang} FROM episodes e WHERE e.title_id = t.id
     AND e.season = (t.next_ep->>'season')::int AND e.episode = (t.next_ep->>'episode')::int) AS next_ep_name`;

/**
 * Karty v danom poradí. Dlhé zoznamy sa počítajú v dvoch krokoch: najprv len id (triedenie bez veľkých
 * stĺpcov, spoločné pre všetky jazyky krajiny), potom texty pár vybraných titulov v jazyku užívateľa.
 */
export async function cardsInOrder<T extends object = object>(c: Ctx, picked: ({ id: number } & T)[]): Promise<(Card & T)[]> {
  if (!picked.length) return [];
  const rows = await sql<Card[]>`SELECT ${card(c)} FROM titles t WHERE t.id = ANY(${picked.map((p) => p.id)}::int[])`;
  const byId = new Map(rows.map((r) => [r.id, r]));
  return picked.flatMap((p) => { const r = byId.get(p.id); return r ? [{ ...r, ...p }] : []; });
}
/** Dvojkroková cache: `ids` platí pre krajinu, výsledok pre krajinu a jazyk. */
export const cachedCards = <T extends object>(c: Ctx, key: string, ids: () => Promise<({ id: number } & T)[]>, ttl = TTL) =>
  cached(`${key}:${c.region}:${c.lang}`, ttl, async () => cardsInOrder<T>(c, await cached(`${key}:${c.region}`, ttl, ids)));

const inRegion = (c: Ctx) => sql`t.regions @> ARRAY[${c.region}]::text[]`;
const onProviders = (c: Ctx, providers: number[]) =>
  providers.length ? sql`AND t.provider_keys && ${providers.map((p) => `${c.region}:${p}`)}::text[]` : sql``;

export { SORTS, isSort, type SortKey } from "./sorts";
import { SORTS, type SortKey } from "./sorts";
export const isKind = (s: unknown): s is Kind => s === "tv" || s === "movie";
/** V katalógu môžeme zobraziť aj seriály a filmy spolu. */
export type KindOpt = Kind | "all";
const kindCond = (k: KindOpt) => (k === "all" ? sql`TRUE` : sql`t.kind = ${k}`);

export const PAGE_SIZE = 30;

/** Dĺžka: pri filmoch celý film, pri seriáloch dĺžka epizódy. */
function runtimeOne(kind: Kind, r: "short" | "medium" | "long") {
  const [a, b] = kind === "movie" ? [90, 120] : [30, 60];
  const c = r === "short" ? sql`t.runtime > 0 AND t.runtime < ${a}` : r === "medium" ? sql`t.runtime BETWEEN ${a} AND ${b}` : sql`t.runtime > ${b}`;
  return sql`(t.kind = ${kind} AND ${c})`;
}
function runtimeCond(kind: KindOpt, r: "short" | "medium" | "long") {
  return kind === "all" ? sql`AND (${runtimeOne("tv", r)} OR ${runtimeOne("movie", r)})` : sql`AND ${runtimeOne(kind, r)}`;
}

/** Pôvodné jazyky titulov v regióne (pre filter). */
export function languageList(c: Ctx, kind: KindOpt) {
  return cached(`langs:${c.region}:${kind}`, TTL, () => sql<{ code: string; count: number }[]>`
    SELECT original_language AS code, count(*)::int AS count FROM titles t
    WHERE ${kindCond(kind)} AND ${inRegion(c)} AND original_language IS NOT NULL
    GROUP BY 1 HAVING count(*) >= 3 ORDER BY 2 DESC LIMIT 25`);
}

export function catalog(c: Ctx, o: CatalogOpts) {
  return catalogRaw(c, o);
}

export type CatalogOpts = {
  kind: KindOpt; sort: SortKey; providers: number[]; genre: number[]; page: number;
  decade?: number | null; runtime?: "short" | "medium" | "long" | null; language?: string | null; minScore?: number | null;
};

async function catalogRaw(c: Ctx, o: CatalogOpts) {
  const sort = o.kind !== "tv" && o.sort === "next" ? "score" : o.sort;
  const cond = sql`${kindCond(o.kind)} AND ${inRegion(c)} ${onProviders(c, o.providers)}
    ${o.genre.length ? sql`AND t.genre_ids && ${o.genre}::int[]` : sql``}
    ${sort === "next" ? sql`AND t.next_air_date >= ${todayISO()}` : sql``}
    ${sort === "new" ? sql`AND t.release_date <= ${todayISO()}` : sql``}
    ${o.decade ? (o.decade < 1980 ? sql`AND t.year < 1980` : sql`AND t.year BETWEEN ${o.decade} AND ${o.decade + 9}`) : sql``}
    ${o.runtime ? runtimeCond(o.kind, o.runtime) : sql``}
    ${o.language ? sql`AND t.original_language = ${o.language}` : sql``}
    ${o.minScore ? sql`AND t.score >= ${o.minScore}` : sql``}`;
  const offset = (Math.max(1, o.page) - 1) * PAGE_SIZE;
  const { page: _page, sort: _sort, ...filter } = o;
  const today = sort === "next" || sort === "new" ? `${sort}${todayISO()}` : "";
  const [rows, total] = await Promise.all([
    cachedCards(c, `cati:${JSON.stringify(o)}`, () => sql<{ id: number }[]>`SELECT t.id FROM titles t WHERE ${cond} ORDER BY ${sql.unsafe(SORTS[sort])} LIMIT ${PAGE_SIZE} OFFSET ${offset}`),
    cached(`catn:${c.region}:${today}:${JSON.stringify(filter)}`, TTL, async () => (await sql<{ count: number }[]>`SELECT count(*)::int AS count FROM titles t WHERE ${cond}`)[0].count),
  ]);
  return { rows: rows as Card[], total };
}

export function upcoming(c: Ctx, limit: number, providers: number[] = [], ids?: number[], days?: number) {
  const today = todayISO();
  const q = () => sql<Card[]>`SELECT ${card(c)} FROM titles t
    WHERE t.kind = 'tv' AND t.next_ep IS NOT NULL AND t.next_air_date >= ${today} AND ${inRegion(c)} ${onProviders(c, providers)}
      ${days != null ? sql`AND t.next_air_date <= ${addDaysISO(today, days)}` : sql``}
      ${ids ? sql`AND t.id = ANY(${ids}::int[])` : sql``}
    ORDER BY t.next_air_date, t.popularity DESC LIMIT ${limit}`;
  return ids ? q() : cached(`up:${c.lang}:${c.region}:${limit}:${providers}:${days}:${today}`, TTL, q);
}

export function topRated(c: Ctx, kind: Kind | null, limit: number, providers: number[] = []) {
  return cachedCards(c, `top:${kind}:${limit}:${providers}`, () => sql<{ id: number }[]>`SELECT t.id FROM titles t
    WHERE t.score IS NOT NULL AND ${inRegion(c)} ${kind ? sql`AND t.kind = ${kind}` : sql``} ${onProviders(c, providers)}
      AND (t.tmdb_votes >= 50 OR t.imdb_votes >= 1000)
    ORDER BY ${sql.unsafe(SORTS.score)} LIMIT ${limit}`);
}

/** Najpopulárnejšie práve teraz (podľa popularity v TMDB). */
export function trending(c: Ctx, kind: Kind | null, limit: number, providers: number[] = []) {
  return cachedCards(c, `trend:${kind}:${limit}:${providers}`, () => sql<{ id: number }[]>`SELECT t.id FROM titles t
    WHERE ${inRegion(c)} ${kind ? sql`AND t.kind = ${kind}` : sql``} ${onProviders(c, providers)}
    ORDER BY t.popularity DESC LIMIT ${limit}`);
}

/** Novinky na platformách (titul sa objavil v posledných dňoch). */
export function newArrivals(c: Ctx, o: { limit: number; providerId?: number; kind?: Kind; days?: number; providers?: number[] }) {
  return cached(`new:${c.lang}:${c.region}:${JSON.stringify(o)}`, TTL, () => sql<(Card & { added: Date; added_provider: number })[]>`
    SELECT ${card(c)}, a.first_seen AS added, a.provider_id AS added_provider FROM (
      SELECT DISTINCT ON (title_id) title_id, first_seen, provider_id FROM availability
      WHERE region = ${c.region} AND NOT initial AND removed_at IS NULL
        AND first_seen > now() - make_interval(days => ${o.days ?? 14})
        ${o.providerId ? sql`AND provider_id = ${o.providerId}` : sql``}
        ${o.providers?.length ? sql`AND provider_id = ANY(${o.providers}::int[])` : sql``}
      ORDER BY title_id, first_seen DESC
    ) a JOIN titles t ON t.id = a.title_id
    ${o.kind ? sql`WHERE t.kind = ${o.kind}` : sql``}
    ORDER BY a.first_seen DESC, t.popularity DESC LIMIT ${o.limit}`);
}

/** Tituly, ktoré nedávno zmizli z platformy. */
export function removedRecently(c: Ctx, limit: number, days = 14, providerId?: number, providers: number[] = []) {
  return cached(`rm:${c.lang}:${c.region}:${limit}:${days}:${providerId}:${providers}`, TTL, () => sql<(Card & { removed: Date; removed_provider: string })[]>`
    SELECT ${card(c)}, a.removed_at AS removed, p.name AS removed_provider FROM (
      SELECT DISTINCT ON (title_id) title_id, removed_at, provider_id FROM availability
      WHERE region = ${c.region} AND removed_at > now() - make_interval(days => ${days})
        ${providerId ? sql`AND provider_id = ${providerId}` : sql``}
        ${providers.length ? sql`AND provider_id = ANY(${providers}::int[])` : sql``}
      ORDER BY title_id, removed_at DESC
    ) a JOIN titles t ON t.id = a.title_id JOIN providers p ON p.id = a.provider_id
    ORDER BY a.removed_at DESC, t.popularity DESC LIMIT ${limit}`);
}

export function providerList(region: string, min = 3, limit = min <= 1 ? 120 : 30) {
  return cached(`prov:${region}:${min}:${limit}`, TTL, () => sql<{ id: number; name: string; logo_path: string | null; slug: string; count: number }[]>`
    SELECT pr.id, pr.name, pr.logo_path, pr.slug, k.count FROM (
      SELECT split_part(x, ':', 2)::int AS id, count(*)::int AS count
      FROM titles t, unnest(t.provider_keys) x WHERE t.regions @> ARRAY[${region}]::text[] AND x LIKE ${`${region}:%`} GROUP BY 1 HAVING count(*) >= ${min}
    ) k JOIN providers pr ON pr.id = k.id ORDER BY k.count DESC, pr.id LIMIT ${limit}`);
}

/** Žánre v regióne. Pri „všetko“ sa rovnaké názvy zo seriálov a filmov zlúčia (ids = všetky ich id). */
export function genreList(c: Ctx, kind: KindOpt) {
  return cached(`genres:${c.lang}:${c.region}:${kind}`, TTL, async () => {
    const n = await cached(`genren:${c.region}:${kind}`, TTL, () => sql<{ kind: string; id: number; count: number }[]>`
      SELECT t.kind, unnest(t.genre_ids) AS id, count(*)::int AS count FROM titles t WHERE ${kindCond(kind)} AND ${inRegion(c)} GROUP BY 1, 2`);
    return sql<{ ids: number[]; name: string; count: number }[]>`
    SELECT array_agg(DISTINCT g.id ORDER BY g.id) AS ids, coalesce(gl.name, ge.name, g.id::text) AS name, sum(g.count)::int AS count
    FROM unnest(${n.map((r) => r.kind)}::text[], ${n.map((r) => r.id)}::int[], ${n.map((r) => r.count)}::int[]) AS g(kind, id, count)
    LEFT JOIN genres gl ON gl.kind = g.kind AND gl.id = g.id AND gl.lang = ${c.lang}
    LEFT JOIN genres ge ON ge.kind = g.kind AND ge.id = g.id AND ge.lang = 'en'
    GROUP BY 2 ORDER BY 2`;
  });
}

/** Všetky názvy žánrov pre jazyk: kľúč „kind:id“. */
export function genreMap(lang: Lang) {
  return cached(`gmap:${lang}`, TTL, async () => {
    const rows = await sql<{ kind: string; id: number; name: string; lang: string }[]>`
      SELECT kind, id, name, lang FROM genres WHERE lang IN (${lang}, 'en') ORDER BY (lang = ${lang})`;
    const m: Record<string, string> = {};
    for (const r of rows) m[`${r.kind}:${r.id}`] = r.name;
    return m;
  });
}

export async function genreNames(kind: Kind, ids: number[], lang: Lang): Promise<string[]> {
  if (!ids.length) return [];
  const rows = await sql<{ id: number; name: string }[]>`
    SELECT id, name FROM genres WHERE kind = ${kind} AND id = ANY(${ids}::int[]) AND lang IN (${lang}, 'en')
    ORDER BY (lang = ${lang}) DESC`;
  const m = new Map<number, string>();
  for (const r of rows) if (!m.has(r.id)) m.set(r.id, r.name);
  return ids.map((i) => m.get(i)).filter((x): x is string => !!x);
}

export async function getTitle(kind: Kind, tmdbId: number) {
  const [t] = await sql<TitleFull[]>`SELECT * FROM titles WHERE kind = ${kind} AND tmdb_id = ${tmdbId}`;
  return t ?? null;
}

export function similar(t: TitleFull, c: Ctx, limit = 6) {
  return sql<Card[]>`SELECT ${card(c)} FROM titles t
    WHERE t.id <> ${t.id} AND t.kind = ${t.kind} AND t.genre_ids && ${t.genre_ids}::int[] AND ${inRegion(c)}
    ORDER BY cardinality(ARRAY(SELECT unnest(t.genre_ids) INTERSECT SELECT unnest(${t.genre_ids}::int[]))) DESC,
             t.score DESC NULLS LAST LIMIT ${limit}`;
}

const likeOf = (q: string) => `%${q.replace(/[%_\\]/g, (m) => "\\" + m)}%`;

export function search(c: Ctx, q: string, limit = 40) {
  const like = likeOf(q);
  return sql<Card[]>`SELECT ${card(c)} FROM titles t
    WHERE t.search_names LIKE lower(${like}) OR t.search_cast LIKE lower(${like})
    ORDER BY (coalesce(t.i18n->${c.lang}->>'name', t.original_name) ILIKE ${q + "%"}) DESC,
             (${c.region} = ANY(t.regions)) DESC, t.popularity DESC LIMIT ${limit}`;
}

export function searchPeople(q: string, limit = 12) {
  return sql<{ id: number; name: string; profile_path: string | null; slug: string | null }[]>`
    SELECT x.id, x.name, x.profile_path, p.slug FROM (
      SELECT DISTINCT ON ((cc->>'id')::int) (cc->>'id')::int AS id, cc->>'name' AS name, cc->>'profile_path' AS profile_path, t.popularity
      FROM titles t, jsonb_array_elements(t."cast") cc
      WHERE t.search_cast LIKE lower(${likeOf(q)}) AND cc->>'name' ILIKE ${likeOf(q)} AND cc ? 'id'
      ORDER BY (cc->>'id')::int, t.popularity DESC
    ) x LEFT JOIN people p ON p.id = x.id ORDER BY x.popularity DESC LIMIT ${limit}`;
}

export async function followedIds(deviceId: string | null): Promise<Set<number>> {
  if (!deviceId) return new Set();
  const rows = await sql<{ title_id: number }[]>`SELECT title_id FROM follows WHERE device_id = ${deviceId}`;
  return new Set(rows.map((r) => r.title_id));
}

export function followed(c: Ctx, deviceId: string) {
  return sql<Card[]>`SELECT ${card(c)} FROM titles t JOIN follows f ON f.title_id = t.id
    WHERE f.device_id = ${deviceId} ORDER BY t.next_air_date NULLS LAST, f.created_at DESC`;
}

export function recommended(c: Ctx, deviceId: string | null, limit = 12) {
  if (!deviceId) return topRated(c, null, limit);
  return sql<Card[]>`
    WITH g AS (SELECT DISTINCT unnest(t.genre_ids) AS genre FROM follows f JOIN titles t ON t.id = f.title_id WHERE f.device_id = ${deviceId})
    SELECT ${card(c)} FROM titles t
    WHERE t.id NOT IN (SELECT title_id FROM follows WHERE device_id = ${deviceId})
      AND t.id NOT IN (SELECT title_id FROM hidden WHERE device_id = ${deviceId}) AND ${inRegion(c)}
      AND (t.tmdb_votes >= 50 OR t.imdb_votes >= 1000)
      AND (NOT EXISTS (SELECT 1 FROM g) OR t.genre_ids && ARRAY(SELECT genre FROM g))
    ORDER BY t.score DESC NULLS LAST, t.popularity DESC LIMIT ${limit}`;
}

/** Moje hodnotenie titulu. Ak seriál nemá celkové hodnotenie, `auto` je priemer z mojich hodnotení jeho epizód. */
export async function myRating(deviceId: string | null, titleId: number) {
  if (!deviceId) return { value: null, auto: null };
  const [r] = await sql<{ value: number | null; avg: number | null; n: number }[]>`SELECT
    (SELECT value FROM ratings WHERE device_id = ${deviceId} AND title_id = ${titleId}) AS value,
    (SELECT round(avg(value))::int FROM episode_ratings WHERE device_id = ${deviceId} AND title_id = ${titleId}) AS avg,
    (SELECT count(*)::int FROM episode_ratings WHERE device_id = ${deviceId} AND title_id = ${titleId}) AS n`;
  return { value: r?.value ?? null, auto: r?.value == null && r?.n ? { value: r.avg!, n: r.n } : null };
}

export type Prefs = { episodes: boolean; seasons: boolean; availability: boolean; reminder: boolean; playlists?: boolean };
export const DEFAULT_PREFS: Prefs = { episodes: true, seasons: true, availability: true, reminder: true };

export async function deviceInfo(deviceId: string | null) {
  if (!deviceId) return { prefs: DEFAULT_PREFS, premiumUntil: null as Date | null, viaPlay: false };
  const [r] = await sql<{ prefs: Partial<Prefs>; premium_until: Date | null; play_token: string | null }[]>`
    SELECT prefs, premium_until, play_token FROM devices WHERE id = ${deviceId}`;
  return { prefs: { ...DEFAULT_PREFS, ...(r?.prefs ?? {}) }, premiumUntil: r?.premium_until ?? null, viaPlay: !!r?.play_token };
}

export function sitemapTitles(lang: Lang, offset: number, limit: number) {
  return sql<{ kind: Kind; tmdb_id: number; slug: string; synced_at: Date }[]>`
    SELECT kind, tmdb_id, coalesce(i18n->${lang}->>'slug', i18n->'en'->>'slug', 'titul') AS slug, synced_at
    FROM titles WHERE cardinality(regions) > 0 ORDER BY popularity DESC OFFSET ${offset} LIMIT ${limit}`;
}

export function sitemapPeople(limit: number) {
  return sql<{ id: number; slug: string; synced_at: Date }[]>`SELECT id, slug, synced_at FROM people ORDER BY popularity DESC LIMIT ${limit}`;
}

/** Karty podľa id (napr. rozpozerané seriály, ktoré užívateľ nesleduje). */
export function cardsByIds(c: Ctx, ids: number[]) {
  if (!ids.length) return Promise.resolve([] as Card[]);
  return sql<Card[]>`SELECT ${card(c)} FROM titles t WHERE t.id = ANY(${ids}::int[])`;
}

/** Dlaždice žánrov pre prázdne hľadanie: najčastejšie žánre v regióne, každý s plagátom populárneho titulu. */
export function genreTiles(c: Ctx, limit = 6) {
  return cached(`gtiles:${c.lang}:${c.region}:${c.region}:${limit}`, TTL, async () => {
    const gs = (await genreList(c, "all")).slice().sort((a, b) => b.count - a.count).slice(0, limit);
    const used: number[] = [];
    const out: { ids: number[]; name: string; poster_path: string | null }[] = [];
    for (const g of gs) {
      const [t] = await sql<{ id: number; poster_path: string | null }[]>`SELECT t.id, t.poster_path FROM titles t
        WHERE t.genre_ids && ${g.ids}::int[] AND ${inRegion(c)} AND t.poster_path IS NOT NULL AND NOT (t.id = ANY(${used}::int[]))
        ORDER BY t.popularity DESC LIMIT 1`;
      if (t) used.push(t.id);
      out.push({ ids: g.ids, name: g.name, poster_path: t?.poster_path ?? null });
    }
    return out;
  });
}

/**
 * Pri filtri „Moje služby“ ukážeme na plagáte platformu, ktorú užívateľ má
 * (titul môže byť aj na Netflixe, ale filter ho našiel kvôli inej službe).
 */
export function mineFirst<T extends { providers: { id: number }[] }>(rows: T[], ids: number[]): T[] {
  if (!ids.length) return rows;
  const rank = (id: number) => (ids.includes(id) ? 0 : 1);
  return rows.map((r) => ({ ...r, providers: [...r.providers].sort((a, b) => rank(a.id) - rank(b.id)) }));
}
