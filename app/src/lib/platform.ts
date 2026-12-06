/** Dopyty pre stránku platformy. */
import { sql } from "./db";
import { cached, TTL } from "./cache";
import { addDaysISO, todayISO } from "./format";
import { card, type Card, type Ctx } from "./queries";

const onP = (c: Ctx, pid: number) => sql`t.provider_keys @> ARRAY[${`${c.region}:${pid}`}]::text[]`;

/** Čísla pod hlavičkou: titulov, nové a odišlé za 7 dní, priemerné skóre. */
export function providerStats(c: Ctx, pid: number) {
  return cached(`pstat:${c.region}:${pid}`, TTL, async () => {
    const [r] = await sql<{ total: number; avg: number | null; added: number; removed: number }[]>`SELECT
      (SELECT count(*)::int FROM titles t WHERE ${onP(c, pid)}) AS total,
      (SELECT round(avg(t.score))::int FROM titles t WHERE ${onP(c, pid)} AND t.score IS NOT NULL) AS avg,
      (SELECT count(DISTINCT title_id)::int FROM availability WHERE region = ${c.region} AND provider_id = ${pid}
         AND NOT initial AND removed_at IS NULL AND first_seen > now() - interval '7 days') AS added,
      (SELECT count(DISTINCT title_id)::int FROM availability WHERE region = ${c.region} AND provider_id = ${pid}
         AND removed_at > now() - interval '7 days') AS removed`;
    return r;
  });
}

export type WeekEpisode = Card & { season: number; episode: number; ep_name: string | null; air_date: string };

/** Epizódy seriálov z platformy, ktoré vychádzajú od včera do týždňa. */
export function episodesThisWeek(c: Ctx, pid: number, limit = 8) {
  const today = todayISO();
  return cached(`pweek:${c.lang}:${c.region}:${pid}:${today}`, TTL, () => sql<WeekEpisode[]>`
    SELECT * FROM (
      SELECT DISTINCT ON (t.id) ${card(c)}, e.season, e.episode, coalesce(e.names->>${c.lang}, e.names->>'en') AS ep_name, e.air_date::text AS air_date
      FROM episodes e JOIN titles t ON t.id = e.title_id
      WHERE e.season > 0 AND e.air_date BETWEEN ${addDaysISO(today, -1)} AND ${addDaysISO(today, 6)} AND ${onP(c, pid)}
      ORDER BY t.id, e.air_date, e.season, e.episode
    ) x ORDER BY x.air_date, x.next_air_date NULLS LAST LIMIT ${limit}`);
}

/** Žánre v ponuke platformy (najčastejšie). */
export function providerGenres(c: Ctx, pid: number, limit = 8) {
  return cached(`pgen:${c.lang}:${c.region}:${pid}`, TTL, () => sql<{ ids: number[]; name: string; count: number }[]>`
    SELECT array_agg(DISTINCT g.id) AS ids, coalesce(gl.name, ge.name, g.id::text) AS name, sum(g.n)::int AS count FROM (
      SELECT t.kind, unnest(t.genre_ids) AS id, count(*)::int AS n FROM titles t WHERE ${onP(c, pid)} GROUP BY 1, 2
    ) g
    LEFT JOIN genres gl ON gl.kind = g.kind AND gl.id = g.id AND gl.lang = ${c.lang}
    LEFT JOIN genres ge ON ge.kind = g.kind AND ge.id = g.id AND ge.lang = 'en'
    GROUP BY 2 ORDER BY 3 DESC LIMIT ${limit}`);
}

export type MineOn = Card & { runtime: number | null; left_min: number };

/**
 * Tituly zo zoznamu užívateľa (Chcem vidieť + sledované), ktoré sú na platforme,
 * aj s tým, koľko minút z nich ešte nevidel (filmy celé, seriály nepozreté vydané epizódy).
 */
export function myTitlesOn(c: Ctx, deviceId: string, pid: number) {
  const today = todayISO();
  return sql<MineOn[]>`
    SELECT ${card(c)}, t.runtime,
      CASE WHEN t.kind = 'movie' THEN
        CASE WHEN EXISTS (SELECT 1 FROM watched w WHERE w.device_id = ${deviceId} AND w.title_id = t.id AND w.season = 0) THEN 0 ELSE coalesce(t.runtime, 110) END
      ELSE (SELECT coalesce(sum(coalesce(e.runtime, t.runtime, 45)), 0)::int FROM episodes e
        WHERE e.title_id = t.id AND e.season > 0 AND e.air_date <= ${today}
          AND NOT EXISTS (SELECT 1 FROM watched w WHERE w.device_id = ${deviceId} AND w.title_id = t.id AND w.season = e.season AND w.episode = e.episode))
      END AS left_min
    FROM titles t
    WHERE ${onP(c, pid)} AND t.id IN (SELECT title_id FROM want WHERE device_id = ${deviceId} UNION SELECT title_id FROM follows WHERE device_id = ${deviceId})
      AND t.id NOT IN (SELECT title_id FROM hidden WHERE device_id = ${deviceId})
    ORDER BY t.popularity DESC LIMIT 60`;
}

/** Verdikt „Oplatí sa ti?“ podľa ceny za hodinu pozerania. */
export function worthVerdict(price: number, minutes: number, cheap: number): { perHour: number | null; level: "good" | "ok" | "bad" | "none"; pos: number } {
  if (minutes < 60) return { perHour: null, level: "none", pos: 0 };
  const perHour = price / (minutes / 60);
  // `cheap` = cena lístka do kina v mene platformy; hodina za ňu je hranica „neoplatí sa“.
  const ratio = perHour / cheap;
  const level = ratio <= 0.25 ? "good" : ratio <= 0.6 ? "ok" : "bad";
  return { perHour, level, pos: Math.max(4, Math.min(96, Math.round((1 - Math.min(ratio, 1)) * 100))) };
}
