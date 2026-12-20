import { sql } from "./db";
import { cached } from "./cache";
import { log, syncTitle } from "./sync";
import { tmdb, tmdbConfigured, type Kind } from "./tmdb";
import { ALL_LOCALES, type Lang } from "./locales";

/**
 * Vyhľadávanie aj mimo katalógu: nové a pripravované seriály/filmy (napr. premiéra o týždeň), ktoré
 * robot ešte nestihol pridať. Hľadáme v TMDB, chýbajúce tituly hneď pridáme (najviac pár naraz,
 * s časovým limitom), zvyšok dobehne na pozadí a ukáže sa pri ďalšom hľadaní.
 */
const syncing = new Set<string>();

export async function addMissingFromTmdb(q: string, lang: Lang): Promise<number> {
  const key = q.toLowerCase();
  if (key.length < 3 || !tmdbConfigured()) return 0;
  const hits = await cached(`tmdbq:${lang}:${key}`, 6 * 3600, async () => {
    const res = await tmdb<{ results: any[] }>("/search/multi", { query: q, language: ALL_LOCALES[lang].tmdb, include_adult: "false" });
    return res.results
      .filter((r) => (r.media_type === "tv" || r.media_type === "movie") && (r.popularity ?? 0) >= 1 && (r.poster_path || r.backdrop_path))
      .slice(0, 6)
      .map((r) => ({ kind: r.media_type as Kind, id: r.id as number }));
  }).catch(() => []);
  if (!hits.length) return 0;
  const have = await sql<{ kind: Kind; tmdb_id: number }[]>`
    SELECT kind, tmdb_id FROM titles WHERE tmdb_id = ANY(${hits.map((h) => h.id)}::int[])`;
  const missing = hits.filter((h) => !have.some((x) => x.kind === h.kind && x.tmdb_id === h.id) && !syncing.has(`${h.kind}:${h.id}`));
  if (!missing.length) return 0;
  const jobs = missing.slice(0, 4).map((h) => {
    const k = `${h.kind}:${h.id}`;
    syncing.add(k);
    return syncTitle(h.kind, h.id).then(() => 1, (e) => { log(`Hľadanie: ${k}`, e?.message); return 0; }).finally(() => syncing.delete(k));
  });
  // Na odpoveď čakáme najviac 4 s; čo nestihne, uloží sa aj tak.
  const done = await Promise.race([Promise.all(jobs), new Promise<number[]>((r) => setTimeout(() => r([]), 4000))]);
  return done.reduce((a, b) => a + b, 0);
}
