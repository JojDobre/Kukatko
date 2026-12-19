import { deviceId, isPremium } from "@/lib/device";
import { selectedPlats } from "@/lib/prefs";
import { followedIds, mineFirst, newArrivals, providerList, topRated, upcoming, type Card } from "@/lib/queries";
import { continueWatching, newCounts } from "@/lib/extra";
import { activePromo } from "@/lib/promo";
import { daysUntil, hue, img, todayISO, tone } from "@/lib/format";
import { titleHref } from "@/lib/links";
import { platformStyle } from "@/lib/platforms";
import { tvBestToday, tvHasData } from "@/lib/tvguide";
import { ALL_LOCALES, type Lang } from "@/lib/locales";
import type { HPItem, HPProv } from "@/components/home/HomePlatforms";
import type { ScreenBase } from "./types";

/** Kedy titul pribudol: Dnes / Včera / Po. */
function ago(date: Date, lang: Lang, d: { today: string; yesterday: string }) {
  const days = Math.floor((Date.now() - date.getTime()) / 86400_000);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  if (days <= 0) return cap(d.today);
  if (days === 1) return cap(d.yesterday);
  return cap(date.toLocaleDateString(ALL_LOCALES[lang].intl, { weekday: "short" }).replace(".", ""));
}

export async function loadHome({ lang, d, ctx }: ScreenBase) {
  const dev = await deviceId();
  const plats = await selectedPlats(ctx.region);
  const today = todayISO();
  const [up0, topTv0, topMovies0, fol, premium, provs, cont, hasTv] = await Promise.all([
    upcoming(ctx, 12, plats),
    topRated(ctx, "tv", 10, plats),
    topRated(ctx, "movie", 10, plats),
    followedIds(dev),
    isPremium(dev),
    providerList(ctx.region, 3),
    dev ? continueWatching(ctx, dev, today, 3) : Promise.resolve([]),
    tvHasData(ctx.region),
  ]);
  const [up, topTv, topMovies] = [up0, topTv0, topMovies0].map((l) => mineFirst(l, plats));
  if (!up.length && !topTv.length && !topMovies.length) return { empty: true as const };
  const promo = premium ? null : await activePromo(lang);

  // Moje platformy: vybrané v profile, inak 4 najväčšie v krajine.
  const mine = plats.length ? plats.map((id) => provs.find((p) => p.id === id)).filter((p): p is (typeof provs)[number] => !!p) : provs;
  const icons = mine.slice(0, 4);
  const [counts, newLists] = await Promise.all([
    newCounts(ctx.region, icons.map((p) => p.id)),
    Promise.all(icons.map((p) => newArrivals(ctx, { limit: 10, providerId: p.id, days: 14 }))),
  ]);
  const item = (s: Card, sub = ""): HPItem => ({
    id: s.id, name: s.name, href: titleHref(lang, s), poster: img(s.poster_path, "w185"), score: s.score, tone: tone(s.score), ago: sub, hue: hue(s.id),
  });
  const hpProvs: HPProv[] = icons.map((p) => {
    const st = platformStyle(p.name);
    return { id: p.id, name: p.name, slug: p.slug, logo: img(p.logo_path, "w92"), color: st.color, short: st.short, fresh: counts[p.id] ?? 0 };
  });
  const hpItems = Object.fromEntries(icons.map((p, i) => [p.id, newLists[i].map((s) => item(s, ago(s.added, lang, d.time)))]));

  // Tip na večer v TV: najlepší film (inak čokoľvek) a ďalšie tri.
  let tv = hasTv ? await tvBestToday(ctx, "movie", 4) : [];
  if (hasTv && tv.length < 2) tv = await tvBestToday(ctx, "all", 4);

  const f = up[0] ?? topTv[0] ?? topMovies[0];
  return {
    empty: false as const,
    f, fFollowed: fol.has(f.id),
    week: up.slice(1).filter((s) => (daysUntil(s.next_air_date) ?? 99) <= 7).slice(0, 5),
    fan: [...topMovies, ...topTv].filter((s) => s.poster_path).slice(0, 3),
    cont, hpProvs, hpItems, tv, promo, premium,
    topTv: topTv.map((s) => item(s)), topMovies: topMovies.map((s) => item(s)),
  };
}
export type HomeData = Awaited<ReturnType<typeof loadHome>>;
