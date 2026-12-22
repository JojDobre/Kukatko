/** Zberateľský album: za dopozeraný film alebo seriál dostane užívateľ kartu. */
import { sql } from "./db";
import { addDaysISO, todayISO } from "./format";
import { card, type Card, type Ctx } from "./queries";
import { asRarity, type Rarity } from "./rarity";
import type { Kind } from "./tmdb";

/** Nové tituly majú málo hlasov len preto, že sú nové: prvé 3 mesiace majú kartu „Premiéra“. */
const PREMIERE_DAYS = 90;

/**
 * Prepočíta vzácnosť všetkých titulov (robot, raz za noc).
 *  - Známosť = počet hlasov na TMDB alebo IMDb (IMDb má rádovo viac hlasov, preto / 60) + diváci na Seeno.
 *  - 60 % najznámejších = bežná, ďalších 25 % = neobvyklá, zvyšných 15 % = vzácna.
 *  - Legendárna = 3 % najlepšie hodnotených spomedzi málo známych (samotná neznámosť nestačí).
 *  - Domáca tvorba má na svetových weboch vždy málo hlasov, porovnáva sa preto medzi sebou.
 */
export async function computeRarity() {
  const r = await sql`
    WITH base AS (
      SELECT t.id, t.score, t.popularity,
        CASE WHEN t.original_language IN ('sk', 'cs') THEN 'cs' WHEN t.original_language IN ('pl', 'hu', 'tr') THEN t.original_language ELSE '*' END AS grp,
        greatest(t.tmdb_votes, coalesce(t.imdb_votes, 0) / 60) + coalesce(w.n, 0) AS fame,
        (t.tmdb_votes >= 20 OR coalesce(t.imdb_votes, 0) >= 500) AS trusted,
        (t.release_date IS NULL OR t.release_date > ${addDaysISO(todayISO(), -PREMIERE_DAYS)}::date) AS fresh
      FROM titles t LEFT JOIN (SELECT title_id, count(DISTINCT device_id)::int AS n FROM watched GROUP BY 1) w ON w.title_id = t.id
    ), ranked AS (
      SELECT id, grp, score, fame, trusted,
        (row_number() OVER (PARTITION BY grp ORDER BY fame DESC, popularity DESC, id) - 1)::real / count(*) OVER (PARTITION BY grp) AS p,
        count(*) OVER (PARTITION BY grp) AS n
      FROM base WHERE NOT fresh
    ), gems AS (
      SELECT id FROM (
        SELECT id, n, row_number() OVER (PARTITION BY grp ORDER BY score DESC, fame, id) AS rn FROM ranked WHERE p >= 0.6 AND trusted AND score >= 75
      ) g WHERE rn <= ceil(n * 0.03)
    ), res AS (
      SELECT b.id, CASE WHEN b.fresh THEN 'premiere' WHEN g.id IS NOT NULL THEN 'legendary'
        WHEN r.p < 0.6 THEN 'common' WHEN r.p < 0.85 THEN 'uncommon' ELSE 'rare' END AS rarity
      FROM base b LEFT JOIN ranked r ON r.id = b.id LEFT JOIN gems g ON g.id = b.id
    )
    UPDATE titles t SET rarity = res.rarity FROM res WHERE res.id = t.id AND t.rarity IS DISTINCT FROM res.rarity`;
  return r.count;
}

/**
 * Pripíše karty za všetko dopozerané a vráti nové. Film = pozretý, seriál = pozreté všetky vydané epizódy.
 * Karta za seriál ostáva, aj keď neskôr vyjde nová séria; zmizne, len keď užívateľ pozretie celé zruší.
 */
export async function awardCards(deviceId: string, titleId?: number): Promise<number[]> {
  const only = titleId ? sql`AND w.title_id = ${titleId}` : sql``;
  await sql`DELETE FROM album_cards w WHERE w.device_id = ${deviceId} ${only}
    AND NOT EXISTS (SELECT 1 FROM watched x WHERE x.device_id = w.device_id AND x.title_id = w.title_id)`;
  const rows = await sql<{ title_id: number }[]>`
    INSERT INTO album_cards (device_id, title_id, earned_at)
    SELECT ${deviceId}, x.title_id, x.at FROM (
      SELECT w.title_id, count(*) AS n, max(w.created_at) AS at FROM watched w WHERE w.device_id = ${deviceId} ${only} GROUP BY 1
    ) x JOIN titles t ON t.id = x.title_id
    WHERE t.kind = 'movie' OR (t.seasons_synced_at IS NOT NULL
      AND x.n >= (SELECT greatest(1, count(*)) FROM episodes e WHERE e.title_id = t.id AND e.season > 0 AND e.air_date <= ${todayISO()}))
    ON CONFLICT DO NOTHING RETURNING title_id`;
  return rows.map((r) => r.title_id);
}

export type NewCard = { name: string; rarity: Rarity; poster: string | null };
/** Po označení ako pozreté: nová karta (ak nejaká pribudla) na oslavnú animáciu. */
export async function newCardFor(deviceId: string, titleId: number, lang: string): Promise<NewCard | null> {
  const got = await awardCards(deviceId, titleId);
  if (!got.length) return null;
  const [t] = await sql<{ name: string; rarity: string | null; poster: string | null }[]>`
    SELECT coalesce(i18n->${lang}->>'name', i18n->'en'->>'name', original_name) AS name, rarity, poster_path AS poster FROM titles WHERE id = ${titleId}`;
  return t ? { ...t, rarity: asRarity(t.rarity) } : null;
}

export type AlbumCard = { id: number; kind: Kind; tmdb_id: number; name: string; slug: string; poster: string | null; year: number | null; rarity: Rarity; score: number | null; votes: number; at: string };
export async function albumCards(deviceId: string, lang: string, limit = 3000): Promise<AlbumCard[]> {
  const rows = await sql<(Omit<AlbumCard, "rarity"> & { rarity: string | null })[]>`
    SELECT t.id, t.kind, t.tmdb_id, coalesce(t.i18n->${lang}->>'name', t.i18n->'en'->>'name', t.original_name) AS name,
      coalesce(t.i18n->${lang}->>'slug', t.i18n->'en'->>'slug', 'titul') AS slug, t.poster_path AS poster, t.year, t.rarity, t.score,
      t.tmdb_votes + coalesce(t.imdb_votes, 0) AS votes, to_char(a.earned_at, 'YYYY-MM-DD') AS at
    FROM album_cards a JOIN titles t ON t.id = a.title_id WHERE a.device_id = ${deviceId}
    ORDER BY a.earned_at DESC, t.id LIMIT ${limit}`;
  return rows.map((r) => ({ ...r, rarity: asRarity(r.rarity) }));
}

export async function hasCard(deviceId: string | null, titleId: number) {
  if (!deviceId) return false;
  return (await sql`SELECT 1 FROM album_cards WHERE device_id = ${deviceId} AND title_id = ${titleId}`).length > 0;
}

/** Legendárne karty, ktoré ešte nemá a môže si ich pozrieť (na svojich platformách, inak kdekoľvek v krajine). */
export function treasureHunt(c: Ctx, deviceId: string | null, providers: number[], limit = 10) {
  return sql<Card[]>`SELECT ${card(c)} FROM titles t
    WHERE t.rarity = 'legendary' AND t.regions @> ARRAY[${c.region}]::text[]
      ${providers.length ? sql`AND t.provider_keys && ${providers.map((p) => `${c.region}:${p}`)}::text[]` : sql``}
      ${deviceId ? sql`AND NOT EXISTS (SELECT 1 FROM watched w WHERE w.device_id = ${deviceId} AND w.title_id = t.id)
        AND NOT EXISTS (SELECT 1 FROM hidden x WHERE x.device_id = ${deviceId} AND x.title_id = t.id)` : sql``}
    ORDER BY t.score DESC NULLS LAST, t.popularity DESC LIMIT ${limit}`;
}
