/**
 * Ukladanie dát z TMDB do databázy. Používa robot (worker) aj web
 * (napr. epizódy sa stiahnu hneď po tom, ako začneš seriál sledovať).
 */
import { sql } from "./db";
import { slugify } from "./format";
import { LANGS, REGIONS } from "./locales";
import {
  collectionDetails, genreList, mapPerson, mapTitle, mergeSeason, personDetails, seasonDetails, titleDetails,
  type Kind, type TitleRow, type TmdbEpisode,
} from "./tmdb";
import { buildAliases, canonProviders, type Alias } from "./provcanon";

export const log = (...a: unknown[]) => console.log(new Date().toISOString(), ...a);

/** Spustí úlohy s obmedzeným počtom naraz (TMDB povoľuje cca 40 dopytov/s). */
export async function pool<T>(items: T[], limit: number, fn: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) await fn(items[i++]);
    }),
  );
}

/** Varianty platforiem → hlavná platforma (z tabuľky platforiem, obnova raz za 10 minút). */
let aliasCache: { at: number; alias: Alias } | null = null;
export async function providerAliases(): Promise<Alias> {
  if (aliasCache && Date.now() - aliasCache.at < 600_000) return aliasCache.alias;
  const rows = await sql<{ id: number; name: string; logo_path: string | null }[]>`SELECT id, name, logo_path FROM providers`;
  aliasCache = { at: Date.now(), alias: buildAliases(rows) };
  return aliasCache.alias;
}

/**
 * Prepíše už uložené tituly a dostupnosť z variantov platforiem na hlavnú platformu
 * (napr. „Apple TV Amazon Channel“ → „Apple TV“). Bezpečné spúšťať opakovane.
 */
export async function canonicalizeStored() {
  aliasCache = null;
  const alias = await providerAliases();
  if (!alias.size) return 0;
  const ids = [...alias.keys()];
  let n = 0;
  for (;;) {
    const rows = await sql<{ id: number; providers: Record<string, any[]> }[]>`
      SELECT id, providers FROM titles
      WHERE EXISTS (SELECT 1 FROM unnest(provider_keys) k WHERE split_part(k, ':', 2)::int = ANY(${ids}::int[]))
      LIMIT 500`;
    if (!rows.length) break;
    for (const r of rows) {
      const c = canonProviders(r.providers, alias);
      await sql`UPDATE titles SET providers = ${sql.json(c.providers as any)}, provider_keys = ${c.provider_keys} WHERE id = ${r.id}`;
    }
    n += rows.length;
  }
  const pairs = [...alias].map(([from, b]) => ({ from, to: b.id }));
  await sql`INSERT INTO availability (title_id, region, provider_id, first_seen, last_seen, removed_at, initial)
    SELECT a.title_id, a.region, m."to", a.first_seen, a.last_seen, a.removed_at, a.initial
    FROM availability a JOIN jsonb_to_recordset(${sql.json(pairs)}) AS m("from" int, "to" int) ON m."from" = a.provider_id
    ON CONFLICT (title_id, region, provider_id) DO UPDATE SET
      first_seen = LEAST(availability.first_seen, EXCLUDED.first_seen),
      last_seen = GREATEST(availability.last_seen, EXCLUDED.last_seen),
      removed_at = CASE WHEN availability.removed_at IS NULL OR EXCLUDED.removed_at IS NULL THEN NULL ELSE GREATEST(availability.removed_at, EXCLUDED.removed_at) END`;
  await sql`DELETE FROM availability WHERE provider_id = ANY(${ids}::int[])`;
  log(`Platformy: varianty zlúčené v ${n} tituloch`);
  return n;
}

export async function upsertTitle(raw: TitleRow): Promise<number> {
  const r = { ...raw, ...canonProviders(raw.providers, await providerAliases()) };
  const [{ id }] = await sql<{ id: number }[]>`
    INSERT INTO titles (kind, tmdb_id, original_name, original_language, i18n, poster_path, backdrop_path, release_date, year,
      status, genre_ids, seasons, episodes, runtime, creators, "cast", providers, provider_keys, regions, watch_links, trailers,
      next_ep, next_air_date, last_ep, popularity, tmdb_rating, tmdb_votes, imdb_id, crew, videos, collection, ext_reviews, recs, synced_at)
    VALUES (${r.kind}, ${r.tmdb_id}, ${r.original_name}, ${r.original_language}, ${sql.json(r.i18n as any)}, ${r.poster_path},
      ${r.backdrop_path}, ${r.release_date}, ${r.year}, ${r.status}, ${r.genre_ids}, ${r.seasons}, ${r.episodes}, ${r.runtime},
      ${r.creators}, ${sql.json(r.cast)}, ${sql.json(r.providers as any)}, ${r.provider_keys}, ${r.regions},
      ${sql.json(r.watch_links)}, ${sql.json(r.trailers as any)}, ${r.next_ep ? sql.json(r.next_ep) : null}, ${r.next_air_date},
      ${r.last_ep ? sql.json(r.last_ep) : null}, ${r.popularity}, ${r.tmdb_rating}, ${r.tmdb_votes}, ${r.imdb_id},
      ${sql.json(r.crew)}, ${sql.json(r.videos)}, ${r.collection ? sql.json(r.collection) : null}, ${sql.json(r.ext_reviews)}, ${r.recs}, now())
    ON CONFLICT (kind, tmdb_id) DO UPDATE SET
      original_name = EXCLUDED.original_name, original_language = EXCLUDED.original_language,
      i18n = titles.i18n || EXCLUDED.i18n, poster_path = EXCLUDED.poster_path, backdrop_path = EXCLUDED.backdrop_path,
      release_date = EXCLUDED.release_date, year = EXCLUDED.year, status = EXCLUDED.status, genre_ids = EXCLUDED.genre_ids,
      seasons = EXCLUDED.seasons, episodes = EXCLUDED.episodes, runtime = EXCLUDED.runtime, creators = EXCLUDED.creators,
      "cast" = EXCLUDED."cast", providers = EXCLUDED.providers, provider_keys = EXCLUDED.provider_keys, regions = EXCLUDED.regions,
      watch_links = EXCLUDED.watch_links, trailers = EXCLUDED.trailers, next_ep = EXCLUDED.next_ep,
      next_air_date = EXCLUDED.next_air_date, last_ep = EXCLUDED.last_ep, popularity = EXCLUDED.popularity,
      tmdb_rating = EXCLUDED.tmdb_rating, tmdb_votes = EXCLUDED.tmdb_votes,
      imdb_id = COALESCE(EXCLUDED.imdb_id, titles.imdb_id), crew = EXCLUDED.crew, videos = EXCLUDED.videos,
      -- Diely kolekcie (sťahujú sa zvlášť) ponecháme, kým sa kolekcia nezmení.
      collection = CASE WHEN titles.collection->>'id' = EXCLUDED.collection->>'id' THEN titles.collection ELSE EXCLUDED.collection END,
      ext_reviews = CASE WHEN jsonb_array_length(EXCLUDED.ext_reviews) > 0 THEN EXCLUDED.ext_reviews ELSE titles.ext_reviews END,
      recs = EXCLUDED.recs, synced_at = now()
    RETURNING id`;
  await recordAvailability(id, r);
  return id;
}

/**
 * Zapíše, na ktorých platformách je titul práve teraz. Nové objavenie = novinka
 * (okrem úplne prvého stiahnutia titulu). Zmiznutie vyhodnocuje markRemoved().
 */
async function recordAvailability(titleId: number, r: TitleRow) {
  const rows = Object.entries(r.providers).flatMap(([region, list]) => list.map((p) => ({ region, p })));
  if (!rows.length) return;
  const provs = [...new Map(rows.map(({ p }) => [p.id, p])).values()];
  await sql`INSERT INTO providers ${sql(provs.map((p) => ({ id: p.id, name: p.name, logo_path: p.logo_path, slug: slugify(p.name) })), "id", "name", "logo_path", "slug")}
    ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, logo_path = COALESCE(EXCLUDED.logo_path, providers.logo_path)`;
  const [{ known }] = await sql<{ known: boolean }[]>`SELECT EXISTS (SELECT 1 FROM availability WHERE title_id = ${titleId}) AS known`;
  // Jedným príkazom (pri 30 krajinách by to inak bolo stovky dopytov na titul).
  await sql`INSERT INTO availability ${sql(rows.map(({ region, p }) => ({ title_id: titleId, region, provider_id: p.id, initial: !known })), "title_id", "region", "provider_id", "initial")}
    ON CONFLICT (title_id, region, provider_id) DO UPDATE SET
      last_seen = now(),
      first_seen = CASE WHEN availability.removed_at IS NOT NULL THEN now() ELSE availability.first_seen END,
      initial = CASE WHEN availability.removed_at IS NOT NULL THEN false ELSE availability.initial END,
      removed_at = NULL`;
}

/**
 * Titul berieme ako odstránený z platformy, až keď ho tam nevidíme 36 hodín
 * (aspoň dve synchronizácie). Chráni to pred falošnými upozorneniami, keď TMDB
 * na chvíľu vráti neúplné dáta.
 */
export async function markRemoved() {
  const r = await sql`UPDATE availability a SET removed_at = now()
    FROM titles t
    WHERE t.id = a.title_id AND a.removed_at IS NULL AND a.last_seen < now() - interval '36 hours'
      AND t.synced_at > now() - interval '24 hours' AND a.region = ANY(${REGIONS})`;
  log(`Dostupnosť: ${r.count} titulov zmizlo z platforiem`);
}

/** Stiahne epizódy vybraných sezón vo všetkých zapnutých jazykoch. */
export async function syncSeasons(titleId: number, tmdbId: number, seasons: number[]) {
  for (const season of seasons) {
    const perLang: { lang: string; episodes: TmdbEpisode[] }[] = [];
    for (const lang of LANGS) {
      try {
        perLang.push({ lang, episodes: (await seasonDetails(tmdbId, season, lang)).episodes });
      } catch (e: any) {
        if (e?.status === 404) break;
        throw e;
      }
    }
    for (const v of mergeSeason(perLang)) {
      await sql`INSERT INTO episodes (title_id, season, episode, air_date, runtime, names, overviews, still_path, tmdb_rating, tmdb_votes, directors, writers, guests)
        VALUES (${titleId}, ${season}, ${v.episode}, ${v.air_date}, ${v.runtime}, ${sql.json(v.names)}, ${sql.json(v.overviews)}, ${v.still_path},
          ${v.tmdb_rating}, ${v.tmdb_votes}, ${v.directors}, ${v.writers}, ${sql.json(v.guests)})
        ON CONFLICT (title_id, season, episode) DO UPDATE SET air_date = EXCLUDED.air_date, runtime = EXCLUDED.runtime,
          names = episodes.names || EXCLUDED.names, overviews = episodes.overviews || EXCLUDED.overviews,
          still_path = COALESCE(EXCLUDED.still_path, episodes.still_path), tmdb_rating = EXCLUDED.tmdb_rating, tmdb_votes = EXCLUDED.tmdb_votes,
          directors = EXCLUDED.directors, writers = EXCLUDED.writers, guests = EXCLUDED.guests`;
    }
  }
}

const collectionMemo = new Map<number, Promise<unknown>>();
/**
 * Diely filmovej série (napr. všetky Duny vrátane ohlásených). Obnova raz za 7 dní;
 * v rámci jednej synchronizácie sa tá istá kolekcia sťahuje len raz.
 */
export async function syncCollection(titleId: number) {
  const [row] = await sql<{ c: { id: number; name: string; parts?: unknown[]; parts_at?: string } | null }[]>`SELECT collection AS c FROM titles WHERE id = ${titleId}`;
  const c = row?.c;
  if (!c?.id || (c.parts && c.parts_at && Date.now() - Date.parse(c.parts_at) < 7 * 864e5)) return;
  let job = collectionMemo.get(c.id);
  if (!job) {
    job = collectionDetails(c.id).then((d) => ({
      id: d.id, name: d.name || c.name,
      names: Object.fromEntries((d.translations?.translations ?? []).filter((x) => (LANGS as string[]).includes(x.iso_639_1) && x.data?.title).map((x) => [x.iso_639_1, x.data.title])),
      parts_at: new Date().toISOString(),
      parts: (d.parts ?? []).map((p) => ({ tmdb_id: p.id, name: p.title, release_date: p.release_date || null, poster_path: p.poster_path ?? null }))
        .sort((a, b) => (a.release_date ?? "9999").localeCompare(b.release_date ?? "9999")),
    }));
    collectionMemo.set(c.id, job);
    if (collectionMemo.size > 2000) collectionMemo.clear();
  }
  const full = await job;
  await sql`UPDATE titles SET collection = ${sql.json(full as any)} WHERE (collection->>'id')::int = ${c.id}`;
}

/** Stiahne jeden titul z TMDB a uloží ho. Pri seriáloch aj aktuálnu sezónu, pri filmoch diely série. */
export async function syncTitle(kind: Kind, tmdbId: number) {
  const d = await titleDetails(kind, tmdbId);
  const r = mapTitle(kind, d);
  const id = await upsertTitle(r);
  if (r.collection) await syncCollection(id).catch((e) => log(`Kolekcia ${r.collection!.id}:`, e.message));
  if (kind === "tv") {
    const season = r.next_ep?.season ?? (r.status === "Returning Series" ? r.last_ep?.season : null);
    if (season) await syncSeasons(id, tmdbId, [season]).catch((e) => log(`Sezóna ${season} (${tmdbId}):`, e.message));
  }
  return id;
}

const running = new Set<number>();
/** Ako syncAllSeasons, ale ten istý seriál nesťahuje dvakrát naraz (napr. pri viacerých návštevníkoch). */
export async function syncAllSeasonsOnce(titleId: number) {
  if (running.has(titleId) || running.size >= 4) return;
  running.add(titleId);
  try { await syncAllSeasons(titleId); } finally { running.delete(titleId); }
}

/** Všetky sezóny seriálu (pre sledovanie pozretých epizód). */
export async function syncAllSeasons(titleId: number) {
  const [t] = await sql<{ tmdb_id: number; seasons: number | null; kind: string }[]>`
    SELECT tmdb_id, seasons, kind FROM titles WHERE id = ${titleId}`;
  if (!t || t.kind !== "tv" || !t.seasons) return;
  await syncSeasons(titleId, t.tmdb_id, Array.from({ length: Math.min(t.seasons, 60) }, (_, i) => i + 1));
  await sql`UPDATE titles SET seasons_synced_at = now() WHERE id = ${titleId}`;
}

export async function syncGenres() {
  for (const kind of ["tv", "movie"] as const) {
    for (const lang of LANGS) {
      const { genres } = await genreList(kind, lang);
      for (const g of genres) {
        await sql`INSERT INTO genres (kind, id, lang, name) VALUES (${kind}, ${g.id}, ${lang}, ${g.name})
          ON CONFLICT (kind, id, lang) DO UPDATE SET name = EXCLUDED.name`;
      }
    }
  }
}

/** Herec z cache, prípadne ho stiahne z TMDB (obnova raz za 14 dní). */
export async function ensurePerson(id: number) {
  const [row] = await sql<{ synced_at: Date; fresh: boolean }[]>`SELECT synced_at,
    (jsonb_array_length(credits) = 0 OR credits->0 ? 'job') AS fresh FROM people WHERE id = ${id}`;
  // Starší formát filmografie (bez rozlíšenia herec/réžia) obnovíme hneď.
  if (row && row.fresh && Date.now() - row.synced_at.getTime() < 14 * 864e5) return true;
  try {
    const p = mapPerson(await personDetails(id));
    await sql`INSERT INTO people (id, name, slug, profile_path, birthday, deathday, birthplace, known_for, bio, credits, popularity, synced_at)
      VALUES (${p.id}, ${p.name}, ${p.slug}, ${p.profile_path}, ${p.birthday}, ${p.deathday}, ${p.birthplace}, ${p.known_for},
        ${sql.json(p.bio as any)}, ${sql.json(p.credits)}, ${p.popularity}, now())
      ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, slug = EXCLUDED.slug, profile_path = EXCLUDED.profile_path,
        birthday = EXCLUDED.birthday, deathday = EXCLUDED.deathday, birthplace = EXCLUDED.birthplace, known_for = EXCLUDED.known_for,
        bio = EXCLUDED.bio, credits = EXCLUDED.credits, popularity = EXCLUDED.popularity, synced_at = now()`;
    return true;
  } catch (e: any) {
    if (!row) log(`Herec ${id}:`, e.message);
    return !!row;
  }
}

