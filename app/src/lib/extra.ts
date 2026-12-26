import { sql } from "./db";
import type { Lang } from "./locales";
import { card, type Card, type Ctx } from "./queries";

/** Skóre epizódy v %: užívatelia (od 3 hodnotení), inak TMDB (od 5 hlasov). */
export const episodeScore = () => sql`round(CASE WHEN e.user_count >= 3 THEN e.user_avg * 10 WHEN e.tmdb_votes >= 5 THEN e.tmdb_rating * 10 END)::int`;

/** Epizódy seriálu s názvami v jazyku a informáciou, či ich zariadenie pozrelo. */
export async function episodesFor(titleId: number, lang: Lang, deviceId: string | null) {
  return sql<{ season: number; episode: number; name: string | null; air_date: string | null; watched: boolean; still_path: string | null; score: number | null }[]>`
    SELECT e.season, e.episode, coalesce(e.names->>${lang}, e.names->>'en') AS name, e.air_date, e.still_path,
      ${episodeScore()} AS score,
      ${deviceId ? sql`EXISTS (SELECT 1 FROM watched w WHERE w.device_id = ${deviceId} AND w.title_id = e.title_id AND w.season = e.season AND w.episode = e.episode)` : sql`false`} AS watched
    FROM episodes e WHERE e.title_id = ${titleId} AND e.season > 0 ORDER BY e.season, e.episode`;
}

/** Rozpozeraté seriály: koľko je pozretých z vydaných a čo je na rade. */
export async function inProgress(deviceId: string, lang: Lang, today: string) {
  return sql<{ title_id: number; watched: number; aired: number; next_season: number | null; next_episode: number | null; next_name: string | null }[]>`
    SELECT e.title_id,
      count(*) FILTER (WHERE w.device_id IS NOT NULL)::int AS watched,
      count(*)::int AS aired,
      (array_agg(e.season ORDER BY e.season, e.episode) FILTER (WHERE w.device_id IS NULL))[1] AS next_season,
      (array_agg(e.episode ORDER BY e.season, e.episode) FILTER (WHERE w.device_id IS NULL))[1] AS next_episode,
      (array_agg(coalesce(e.names->>${lang}, e.names->>'en') ORDER BY e.season, e.episode) FILTER (WHERE w.device_id IS NULL))[1] AS next_name
    FROM episodes e
    LEFT JOIN watched w ON w.device_id = ${deviceId} AND w.title_id = e.title_id AND w.season = e.season AND w.episode = e.episode
    WHERE e.season > 0 AND e.air_date <= ${today}
      AND e.title_id IN (SELECT DISTINCT title_id FROM watched WHERE device_id = ${deviceId} AND season > 0)
    GROUP BY e.title_id
    HAVING count(*) FILTER (WHERE w.device_id IS NOT NULL) > 0`;
}

export async function reviewsFor(titleId: number, deviceId: string | null, limit = 30, season = 0, episode = 0) {
  return sql<{ id: number; nickname: string | null; body: string; created_at: Date; rating: number | null; mine: boolean; status: string }[]>`
    SELECT r.id, r.nickname, r.body, r.created_at, r.status, rt.value AS rating,
      ${deviceId ? sql`r.device_id = ${deviceId}` : sql`false`} AS mine
    FROM reviews r
    LEFT JOIN ${season ? sql`episode_ratings rt ON rt.device_id = r.device_id AND rt.title_id = r.title_id AND rt.season = r.season AND rt.episode = r.episode`
      : sql`ratings rt ON rt.device_id = r.device_id AND rt.title_id = r.title_id`}
    WHERE r.title_id = ${titleId} AND r.season = ${season} AND r.episode = ${episode}
      AND (r.status = 'visible' ${deviceId ? sql`OR r.device_id = ${deviceId}` : sql``})
    ORDER BY r.created_at DESC LIMIT ${limit}`;
}

/** Hrubé slová a odkazy: takú recenziu najprv skontroluje človek. */
const BAD = [
  "kurv", "piča", "pica", "pici", "jeb", "kokot", "debil", "zmrd", "čurák", "curak", "hovno", "sráč", "srac", "buzer", "cigán", "cigan",
  "fuck", "shit", "cunt", "bitch", "nigg", "fag", "kurwa", "chuj", "pierdol", "szar", "kurva", "geci", "picsa", "fasz", "scheiß", "scheiss", "fotze", "hurensohn", "wichser",
];
export function needsModeration(text: string) {
  const t = text.toLowerCase();
  return /https?:\/\/|www\.|\.(com|sk|cz|net|ru)\b/.test(t) || BAD.some((w) => t.includes(w));
}

export type EpisodeFull = {
  title_id: number; season: number; episode: number; air_date: string | null; runtime: number | null;
  names: Record<string, string>; overviews: Record<string, string>; still_path: string | null;
  tmdb_rating: number | null; tmdb_votes: number; directors: string[]; writers: string[];
  guests: { id: number; name: string; character: string | null; profile_path: string | null }[];
  user_avg: number | null; user_count: number;
};

export async function getEpisode(titleId: number, season: number, episode: number) {
  const [e] = await sql<EpisodeFull[]>`SELECT * FROM episodes WHERE title_id = ${titleId} AND season = ${season} AND episode = ${episode}`;
  return e ?? null;
}

/** Predchádzajúca a ďalšia epizóda (aj cez hranicu sezóny). */
export async function episodeNeighbors(titleId: number, season: number, episode: number) {
  const [prev] = await sql<{ season: number; episode: number }[]>`SELECT season, episode FROM episodes
    WHERE title_id = ${titleId} AND season > 0 AND (season, episode) < (${season}, ${episode}) ORDER BY season DESC, episode DESC LIMIT 1`;
  const [next] = await sql<{ season: number; episode: number }[]>`SELECT season, episode FROM episodes
    WHERE title_id = ${titleId} AND season > 0 AND (season, episode) > (${season}, ${episode}) ORDER BY season, episode LIMIT 1`;
  return { prev: prev ?? null, next: next ?? null };
}

export async function myEpisodeState(deviceId: string | null, titleId: number, season: number, episode: number) {
  if (!deviceId) return { rating: null as number | null, watched: false, watched_at: null as Date | null };
  const [r] = await sql<{ rating: number | null; watched: boolean; watched_at: Date | null }[]>`SELECT
    (SELECT value FROM episode_ratings WHERE device_id = ${deviceId} AND title_id = ${titleId} AND season = ${season} AND episode = ${episode}) AS rating,
    EXISTS (SELECT 1 FROM watched WHERE device_id = ${deviceId} AND title_id = ${titleId} AND season = ${season} AND episode = ${episode}) AS watched,
    (SELECT created_at FROM watched WHERE device_id = ${deviceId} AND title_id = ${titleId} AND season = ${season} AND episode = ${episode}) AS watched_at`;
  return r;
}

/** Epizódy na mapu stránok (len populárnejšie seriály, kde máme epizódy). */
export function sitemapEpisodes(lang: string, limit: number) {
  return sql<{ tmdb_id: number; slug: string; season: number; episode: number }[]>`
    SELECT t.tmdb_id, coalesce(t.i18n->${lang}->>'slug', t.i18n->'en'->>'slug', 'titul') AS slug, e.season, e.episode
    FROM episodes e JOIN titles t ON t.id = e.title_id
    WHERE e.season > 0 AND e.air_date <= current_date AND cardinality(t.regions) > 0
    ORDER BY t.popularity DESC, e.season, e.episode LIMIT ${limit}`;
}

export type ContinueRow = Card & { next_season: number; next_episode: number; next_name: string | null; season_total: number; season_watched: number; unwatched: number };

/**
 * Domov – „Pokračuj v pozeraní“: rozpozerané seriály, naposledy pozerané prvé, s priebehom aktuálnej série.
 * Patria sem aj sledované seriály, z ktorých ešte nič nie je odškrtnuté (nový seriál), ak im vyšla epizóda odvtedy,
 * čo ich užívateľ sleduje (s rezervou 30 dní). Začína sa sériou, ktorá vtedy bežala, nie dávnou prvou.
 */
export async function continueWatching(c: Ctx, deviceId: string, today: string, limit = 3) {
  return sql<ContinueRow[]>`
    WITH started AS (
      SELECT DISTINCT title_id FROM watched WHERE device_id = ${deviceId} AND season > 0
    ), pick AS (
      SELECT title_id, 1 AS from_season, false AS fresh FROM started
      UNION ALL
      SELECT f.title_id, min(e.season), true FROM follows f
      JOIN episodes e ON e.title_id = f.title_id AND e.season > 0 AND e.air_date <= ${today} AND e.air_date >= f.created_at::date - 30
      WHERE f.device_id = ${deviceId} AND f.title_id NOT IN (SELECT title_id FROM started)
      GROUP BY f.title_id
    ), prog AS (
      SELECT e.title_id,
        (array_agg(e.season ORDER BY e.season, e.episode) FILTER (WHERE w.device_id IS NULL))[1] AS ns,
        (array_agg(e.episode ORDER BY e.season, e.episode) FILTER (WHERE w.device_id IS NULL))[1] AS ne,
        (array_agg(coalesce(e.names->>${c.lang}, e.names->>'en') ORDER BY e.season, e.episode) FILTER (WHERE w.device_id IS NULL))[1] AS nn,
        coalesce(max(w.created_at), max(e.air_date)::timestamptz) AS last, count(*) FILTER (WHERE w.device_id IS NULL) AS left_n
      FROM pick k JOIN episodes e ON e.title_id = k.title_id AND e.season >= k.from_season
      LEFT JOIN watched w ON w.device_id = ${deviceId} AND w.title_id = e.title_id AND w.season = e.season AND w.episode = e.episode
      WHERE e.air_date <= ${today}
      GROUP BY e.title_id, k.fresh
      HAVING (k.fresh OR count(*) FILTER (WHERE w.device_id IS NOT NULL) > 0) AND count(*) FILTER (WHERE w.device_id IS NULL) > 0
    )
    SELECT ${card(c)}, p.ns AS next_season, p.ne AS next_episode, p.nn AS next_name, p.left_n::int AS unwatched,
      (SELECT count(*) FROM episodes x WHERE x.title_id = p.title_id AND x.season = p.ns)::int AS season_total,
      (SELECT count(*) FROM watched x WHERE x.device_id = ${deviceId} AND x.title_id = p.title_id AND x.season = p.ns)::int AS season_watched
    FROM prog p JOIN titles t ON t.id = p.title_id
    WHERE t.id NOT IN (SELECT title_id FROM hidden WHERE device_id = ${deviceId})
    ORDER BY p.last DESC NULLS LAST LIMIT ${limit}`;
}

/** Počet novinok za posledných `days` dní pre každú platformu (rovnaké pravidlá ako newArrivals). */
export async function newCounts(region: string, providerIds: number[], days = 14) {
  if (!providerIds.length) return {} as Record<number, number>;
  const rows = await sql<{ provider_id: number; n: number }[]>`
    SELECT provider_id, count(DISTINCT title_id)::int AS n FROM availability
    WHERE region = ${region} AND NOT initial AND removed_at IS NULL AND first_seen > now() - make_interval(days => ${days})
      AND provider_id = ANY(${providerIds}::int[])
    GROUP BY 1`;
  return Object.fromEntries(rows.map((r) => [r.provider_id, r.n])) as Record<number, number>;
}
