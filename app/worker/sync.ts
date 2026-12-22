import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { sql } from "../src/lib/db";
import { discoverPage, tmdbConfigured, type Kind } from "../src/lib/tmdb";
import { omdbByImdbId } from "../src/lib/omdb";
import { fixPlaylists } from "../src/lib/playlists";
import { buildSagas, missingParts } from "../src/lib/sagas";
import { computeRarity } from "../src/lib/album";
import { todayISO } from "../src/lib/format";
import { COUNTRIES, MAIN_REGIONS } from "../src/lib/locales";
import { log, markRemoved, pool, syncAllSeasons, syncGenres, syncTitle } from "../src/lib/sync";

export async function migrate() {
  const file = fileURLToPath(new URL("../db/schema.sql", import.meta.url));
  await sql.unsafe(await readFile(file, "utf8"));
  log("Schéma databázy je aktuálna");
}

async function setState(key: string, value: unknown) {
  await sql`INSERT INTO kv (key, value) VALUES (${key}, ${sql.json(value as any)})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
}

async function syncMany(items: { kind: Kind; id: number }[], label: string) {
  let ok = 0, fail = 0;
  await pool(items, 8, async ({ kind, id }) => {
    try {
      await syncTitle(kind, id);
      ok++;
    } catch (e) {
      fail++;
      log(`Chyba pri ${kind} ${id}:`, (e as Error).message);
    }
  });
  log(`${label}: uložených ${ok}, chýb ${fail}`);
  return { ok, fail };
}

/**
 * Nočná úloha: populárne seriály a filmy dostupné v každom regióne,
 * plus všetko, čo už máme na platformách, čo sa sleduje alebo pokračuje.
 */
export async function fullSync() {
  const pages = Number(process.env.SYNC_PAGES ?? 25);       // 20 titulov na stranu
  const moviePages = Number(process.env.SYNC_MOVIE_PAGES ?? pages);
  const want = new Map<string, { kind: Kind; id: number }>();
  const add = (kind: Kind, id: number) => want.set(`${kind}:${id}`, { kind, id });

  await syncGenres().catch((e) => log("Žánre:", e.message));
  const extraPages = Number(process.env.SYNC_PAGES_EXTRA ?? 3);   // ostatné krajiny (USA, EÚ) v menšom rozsahu
  for (const region of COUNTRIES) {
    const main = MAIN_REGIONS.includes(region);
    for (const [kind, max] of [["tv", main ? pages : extraPages], ["movie", main ? moviePages : extraPages]] as const) {
      for (let p = 1; p <= max; p++) {
        const res = await discoverPage(kind, region, p);
        res.results.forEach((r) => add(kind, r.id));
        if (p >= res.total_pages) break;
      }
    }
  }
  log(`TMDB discover (${COUNTRIES.length} krajín): ${want.size} titulov`);
  const top = want.size;
  await backfill(add, pages, moviePages);
  log(`Dopĺňanie katalógu: +${want.size - top} titulov`);

  // Tituly mimo dnešného výberu: pokračujúce a sledované každú noc, ostatné z platforiem raz za pár dní.
  const refreshDays = Number(process.env.SYNC_REFRESH_DAYS ?? 3);
  const extra = await sql<{ kind: Kind; tmdb_id: number }[]>`
    SELECT kind, tmdb_id FROM titles
    WHERE (cardinality(regions) > 0 AND synced_at < now() - make_interval(days => ${refreshDays}))
       OR status IN ('Returning Series', 'In Production', 'Planned', 'Post Production')
       OR id IN (SELECT DISTINCT title_id FROM follows)`;
  extra.forEach((r) => add(r.kind, r.tmdb_id));

  const res = await syncMany([...want.values()], "Nočná synchronizácia");
  await markRemoved();
  await syncFollowedSeasons();
  await syncRatings();
  await setState("last_full_sync", { at: new Date().toISOString(), ...res });
  return res;
}

/**
 * Postupné dopĺňanie celého katalógu: každú noc ďalších SYNC_BACKFILL_PAGES strán
 * (za tými najpopulárnejšími) pre každú krajinu jazyka. Kde sme skončili, si pamätáme
 * v kv; po dosiahnutí konca zoznamu začneme odznova.
 */
async function backfill(add: (k: Kind, id: number) => void, pages: number, moviePages: number) {
  const step = Number(process.env.SYNC_BACKFILL_PAGES ?? 20);
  if (step <= 0) return;
  const [st] = await sql<{ value: Record<string, number> }[]>`SELECT value FROM kv WHERE key = 'backfill'`;
  const cur: Record<string, number> = { ...(st?.value ?? {}) };
  for (const region of MAIN_REGIONS) {
    for (const [kind, first] of [["tv", pages + 1], ["movie", moviePages + 1]] as const) {
      const key = `${region}:${kind}`;
      let p = Math.max(first, cur[key] ?? first);
      for (let i = 0; i < step; i++, p++) {
        // TMDB discover vráti najviac 500 strán.
        const res = await discoverPage(kind, region, p).catch((e) => (log(`Dopĺňanie ${key} s.${p}:`, e.message), null));
        if (!res) break;
        res.results.forEach((r) => add(kind, r.id));
        if (p >= Math.min(res.total_pages, 500)) { p = first; break; }
      }
      cur[key] = p; // ďalšia strana na stiahnutie (pri chybe tá istá znova)
    }
  }
  await setState("backfill", cur);
}

/** Hodinová úloha: obnoví seriály, ktorým práve vychádza epizóda. */
export async function hourlySync() {
  const rows = await sql<{ kind: Kind; tmdb_id: number }[]>`
    SELECT kind, tmdb_id FROM titles
    WHERE next_air_date <= (${todayISO()}::date + 1)
       OR (id IN (SELECT DISTINCT title_id FROM follows) AND synced_at < now() - interval '12 hours')`;
  if (rows.length) await syncMany(rows.map((r) => ({ kind: r.kind, id: r.tmdb_id })), "Hodinová obnova");
  await syncFollowedSeasons(20);
  await setState("last_hourly_sync", { at: new Date().toISOString() });
}

/** Všetky epizódy sledovaných seriálov (kvôli odškrtávaniu pozretých). Raz za 7 dní. */
export async function syncFollowedSeasons(limit = 200) {
  const rows = await sql<{ id: number }[]>`
    SELECT t.id FROM titles t
    WHERE t.kind = 'tv' AND (t.id IN (SELECT DISTINCT title_id FROM follows) OR t.id IN (SELECT DISTINCT title_id FROM watched WHERE season > 0))
      AND (t.seasons_synced_at IS NULL OR t.seasons_synced_at < now() - interval '7 days')
    ORDER BY t.seasons_synced_at NULLS FIRST LIMIT ${limit}`;
  await pool(rows, 4, async (r) => {
    try { await syncAllSeasons(r.id); } catch (e) { log(`Epizódy titulu ${r.id}:`, (e as Error).message); }
  });
  if (rows.length) log(`Epizódy sledovaných seriálov: ${rows.length}`);
}

/** Hodnotenia z OMDb v rámci denného limitu. Najprv tie, ktoré nemáme vôbec alebo najdlhšie. */
export async function syncRatings() {
  if (!process.env.OMDB_API_KEY) return log("OMDB_API_KEY nie je nastavený, hodnotenia IMDb/RT preskakujem");
  const today = todayISO();
  const budgetDay = Number(process.env.OMDB_DAILY_LIMIT ?? 900);
  const [state] = await sql<{ value: { day: string; used: number } }[]>`SELECT value FROM kv WHERE key = 'omdb'`;
  let used = state?.value.day === today ? state.value.used : 0;
  const left = budgetDay - used;
  if (left <= 0) return log("OMDb: denný limit vyčerpaný");

  const rows = await sql<{ id: number; imdb_id: string }[]>`
    SELECT id, imdb_id FROM titles
    WHERE imdb_id IS NOT NULL AND (omdb_checked_at IS NULL OR omdb_checked_at < now() - interval '7 days')
    ORDER BY omdb_checked_at NULLS FIRST, popularity DESC LIMIT ${left}`;
  let done = 0;
  for (const r of rows) {
    const res = await omdbByImdbId(r.imdb_id).catch((e) => (log("OMDb:", e.message), undefined));
    used++;
    if (res === "limit") break;
    if (res === undefined) continue;
    await sql`UPDATE titles SET omdb_checked_at = now(),
      imdb_rating = ${res?.imdb_rating ?? null}, imdb_votes = ${res?.imdb_votes ?? null}, rt_rating = ${res?.rt_rating ?? null}
      WHERE id = ${r.id}`;
    done++;
  }
  await setState("omdb", { day: today, used });
  log(`OMDb: aktualizovaných ${done} titulov (dnes použitých ${used}/${budgetDay})`);
}

/** Zmaže staré záznamy, ktoré už netreba. */
export async function cleanup() {
  await sql`DELETE FROM transfer_codes WHERE expires_at < now()`;
  await sql`DELETE FROM notifications_sent WHERE sent_at < now() - interval '120 days'`;
  await sql`DELETE FROM devices d WHERE last_seen < now() - interval '400 days'
    AND NOT EXISTS (SELECT 1 FROM follows f WHERE f.device_id = d.id)
    AND (premium_until IS NULL OR premium_until < now())`;
  await fixPlaylists();
}

/** Série a vzácnosť kariet. Chýbajúce diely sérií postupne doplní do katalógu (SYNC_SAGA_PARTS za noc). */
export async function syncSagas(download = true) {
  let n = await buildSagas();
  const limit = Number(process.env.SYNC_SAGA_PARTS ?? 300);
  if (download && tmdbConfigured() && limit > 0) {
    const miss = await missingParts(limit);
    if (miss.length) {
      await syncMany(miss.map((x) => ({ kind: x.kind, id: x.tmdb_id })), "Chýbajúce diely sérií");
      n = await buildSagas();
    }
  }
  const r = await computeRarity();
  log(`Série: ${n}, zmenená vzácnosť kariet: ${r}`);
}
