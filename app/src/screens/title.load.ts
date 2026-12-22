import { after } from "next/server";
import { headers } from "next/headers";
import { permanentRedirect } from "next/navigation";
import { selectedPlats } from "@/lib/prefs";
import { deviceId, isPremium } from "@/lib/device";
import { followedIds, genreNames, myRating, texts } from "@/lib/queries";
import { episodesFor, reviewsFor } from "@/lib/extra";
import { deviceProfile, idSet } from "@/lib/features";
import { castElsewhere, collectionParts, isFavorite, isTab, ratingHistogram, sameCreators, similarTo, watchedState, type DetailTab } from "@/lib/detail";
import { todayISO } from "@/lib/format";
import { tvForTitle } from "@/lib/tvguide";
import { titleHref } from "@/lib/links";
import { syncAllSeasonsOnce } from "@/lib/sync";
import { tmdbConfigured } from "@/lib/tmdb";
import { loadTitle } from "@/lib/title";
import { hasCard } from "@/lib/album";
import { sagaOf } from "@/lib/sagas";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

export async function loadTitleScreen({ lang, d, ctx }: ScreenBase, params: RouteParams, sp: SearchParams) {
  const kind = params.kind === "movie" ? "movie" : "tv";
  const slug = params.slug;
  const tab = sp.tab;
  const t = await loadTitle(kind, slug);
  const tx = texts(t, lang);
  const base = titleHref(lang, { kind: t.kind, tmdb_id: t.tmdb_id, slug: tx.slug });
  const tabs: DetailTab[] = t.kind === "tv" ? ["overview", "episodes", "cast", "reviews", "related"] : ["overview", "cast", "reviews", "related"];
  const cur: DetailTab = isTab(tab) && tabs.includes(tab) ? tab : "overview";
  if (slug !== `${t.tmdb_id}-${tx.slug}`) permanentRedirect(cur === "overview" ? base : `${base}?tab=${cur}`);

  const region = ctx.region;
  const dev = await deviceId();
  // Seriál bez všetkých epizód: stiahneme ich na pozadí (raz), aby sa dali otvárať a odškrtávať.
  // Roboty vyhľadávačov sťahovanie nespúšťajú (inak by prehľadávanie webu zaťažilo TMDB).
  const bot = /bot|crawl|spider|slurp|preview/i.test((await headers()).get("user-agent") ?? "");
  if (t.kind === "tv" && !t.seasons_synced_at && !bot && tmdbConfigured()) after(() => syncAllSeasonsOnce(t.id).catch(() => {}));
  const today = todayISO();
  const [fol, genres, eps, reviews, premium, wants, hides, fav, seen, plats, saga, owned, me] = await Promise.all([
    followedIds(dev), genreNames(t.kind, t.genre_ids, lang),
    t.kind === "tv" ? episodesFor(t.id, lang, dev) : Promise.resolve([]), reviewsFor(t.id, dev), isPremium(dev),
    idSet("want", dev), idSet("hidden", dev), isFavorite(dev, t.id), watchedState(dev, t, today), selectedPlats(region),
    sagaOf(t, lang), hasCard(dev, t.id), dev ? deviceProfile(dev) : null,
  ]);
  const ov = cur === "overview" ? await Promise.all([myRating(dev, t.id), ratingHistogram(t.id), tvForTitle(ctx, t.id)]).then(([mine, hist, onTv]) => ({ mine, hist, onTv })) : null;
  const known = cur === "cast" ? await castElsewhere(t, ctx) : null;
  const related = cur === "related" ? await Promise.all([collectionParts(t, ctx), similarTo(t, ctx, { limit: 6 }), sameCreators(t, ctx)]).then(([col, sim, same]) => ({ col, sim, same })) : null;
  return { t, tx, base, tabs, cur, today, fol, genres, eps, reviews, premium, want: wants.has(t.id), hidden: hides.has(t.id), fav, seen, plats, ov, known, related, saga, owned, nick: me?.name?.split(" ")[0] ?? "" };
}
export type TitleData = Awaited<ReturnType<typeof loadTitleScreen>>;
