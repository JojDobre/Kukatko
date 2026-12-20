import { deviceId } from "@/lib/device";
import { selectedPlats } from "@/lib/prefs";
import { followedIds, genreMap, genreTiles, search, searchPeople, trending, type Card } from "@/lib/queries";
import { img } from "@/lib/format";
import { addMissingFromTmdb } from "@/lib/searchmore";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

const GCOL = ["#3A3A3C", "#E0A21F", "#1A3FA0", "#9B2C55", "#16A361", "#5B2BE0"];

export async function loadSearch({ lang, d, ctx, h }: ScreenBase, params: RouteParams, sp: SearchParams) {
  
  const q = (sp.q ?? "").trim().slice(0, 80);
  const dev = await deviceId();
  const has = q.length >= 2;
  // Nové tituly, ktoré ešte nie sú v katalógu, pridáme z TMDB skôr, ako prehľadáme katalóg.
  if (q.length >= 3) await addMissingFromTmdb(q, lang).catch(() => 0);
  const [rows, people, fol, gm, plats] = await Promise.all([
    has ? search(ctx, q) : Promise.resolve([] as Card[]), has ? searchPeople(q, 12) : Promise.resolve([]),
    followedIds(dev), genreMap(lang), selectedPlats(ctx.region),
  ]);

  if (!has) {
    const [trend, tiles] = await Promise.all([trending(ctx, null, 5), genreTiles(ctx, 6)]);
    return { early: true as const, q, trend, tiles };
  }

  const [best, ...more] = rows;
  const mineP = best ? best.providers.find((p) => plats.includes(p.id)) : undefined;
  const bp = mineP ?? best?.providers[0];
  const bg = best ? img(best.backdrop_path, "w780") ?? img(best.poster_path, "w500") : null;
  return { early: false as const, q, rows, people, fol, gm, best, more, mineP, bp, bg };
}
export type SearchData = Awaited<ReturnType<typeof loadSearch>>;
