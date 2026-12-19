import { deviceId, isPremium } from "@/lib/device";
import { activePromo } from "@/lib/promo";
import { selectedPlats } from "@/lib/prefs";
import { catalog, followedIds, mineFirst, genreList, isKind, isSort, languageList, PAGE_SIZE, providerList, type KindOpt } from "@/lib/queries";
import { page } from "@/lib/page";
import { type Metric } from "@/components/Poster";
import { type FilterState } from "@/lib/catalogUrl";
import { cookies } from "next/headers";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

type SP = Promise<{ kind?: string; sort?: string; genre?: string; page?: string; year?: string; runtime?: string; score?: string; lang?: string; all?: string; view?: string; p?: string }>;

export async function loadCatalog({ lang, d, ctx, h }: ScreenBase, params: RouteParams, sp: SearchParams) {
  
  const kind: KindOpt = isKind(sp.kind) ? sp.kind : "all";
  const sort = isSort(sp.sort) && !(kind !== "tv" && sp.sort === "next") ? sp.sort : "score";
  const genreIds = (sp.genre ?? "").split(".").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 6);
  const pg = Math.max(1, Math.min(500, Number(sp.page) || 1));
  const decade = [2020, 2010, 2000, 1990, 1980, 1970].includes(Number(sp.year)) ? Number(sp.year) : null;
  const runtime = sp.runtime === "short" || sp.runtime === "medium" || sp.runtime === "long" ? sp.runtime : null;
  const minScore = [60, 70, 80, 90].includes(Number(sp.score)) ? Number(sp.score) : null;
  const language = /^[a-z]{2}$/.test(sp.lang ?? "") ? sp.lang! : null;
  const dev = await deviceId();
  const mine = await selectedPlats(ctx.region);
  const all = sp.all === "1";
  const only = /^\d{1,7}$/.test(sp.p ?? "") ? Number(sp.p) : null;
  const plats = only ? [only] : all ? [] : mine;
  const view = sp.view === "list" || sp.view === "grid" ? sp.view : (await cookies()).get("catview")?.value === "list" ? "list" : "grid";
  const [{ rows: raw, total }, provs, genres, langs, fol] = await Promise.all([
    catalog(ctx, { kind, sort, providers: plats, genre: genreIds, page: pg, decade, runtime, minScore, language }),
    providerList(ctx.region),
    genreList(ctx, kind),
    languageList(ctx, kind),
    followedIds(dev),
  ]);
  const rows = mineFirst(raw, plats);
  const premium = await isPremium(dev);
  // Sponzorovaný plagát (F) len v mriežke na prvej strane.
  const sponsor = !premium && view === "grid" && pg === 1 && rows.length > 6 ? await activePromo(lang, "poster") : null;
  const metric: Metric = (["imdb", "tmdb", "rt", "users"] as const).includes(sort as any) ? (sort as Metric) : "score";
  const pages = Math.ceil(total / PAGE_SIZE);
  const state: FilterState = { kind, sort, genre: genreIds.length ? genreIds.join(".") : null, year: decade, runtime, score: minScore, lang: language, all, view, p: only };
  return { pg, mine, view, rows, total, provs, genres, langs, fol, premium, sponsor, metric, pages, state };
}
export type CatalogData = Awaited<ReturnType<typeof loadCatalog>>;
