import { permanentRedirect } from "next/navigation";
import { selectedPlats } from "@/lib/prefs";
import { genreMap, texts } from "@/lib/queries";
import { similarTo, type SimilarFilter } from "@/lib/detail";
import { titleHref } from "@/lib/links";
import { loadTitle } from "@/lib/title";
import { isSimilarFilter } from "@/lib/similar";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

export async function loadSimilar({ lang, ctx, h }: ScreenBase, params: RouteParams, sp: SearchParams) {
  const kind = params.kind === "movie" ? "movie" : "tv";
  const t = await loadTitle(kind, params.slug);
  const tx = texts(t, lang);
  const good = `${t.tmdb_id}-${tx.slug}`;
  if (params.slug !== good) permanentRedirect(h(`/${kind}/${good}/similar`));
  const filter: SimilarFilter = isSimilarFilter(sp.f) ? sp.f : "all";
  const plats = await selectedPlats(ctx.region);
  const f: SimilarFilter = filter === "mine" && !plats.length ? "all" : filter;
  const [rows, gm] = await Promise.all([
    similarTo(t, ctx, { limit: 36, kind: f === "tv" || f === "movie" ? f : "all", providers: f === "mine" ? plats : [] }),
    genreMap(lang),
  ]);
  const base = titleHref(lang, { kind: t.kind, tmdb_id: t.tmdb_id, slug: tx.slug });
  return { t: { id: t.id, poster_path: t.poster_path }, name: tx.name, base, f, hasMine: plats.length > 0, rows, gm };
}
export type SimilarData = Awaited<ReturnType<typeof loadSimilar>>;
