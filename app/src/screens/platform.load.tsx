import { notFound } from "next/navigation";
import { deviceId } from "@/lib/device";
import { followedIds, newArrivals, providerList, removedRecently, trending, type Ctx } from "@/lib/queries";
import { continueWatching } from "@/lib/extra";
import { episodesThisWeek, myTitlesOn, providerGenres, providerStats, worthVerdict } from "@/lib/platform";
import { todayISO } from "@/lib/format";
import { platformPrice, platformStyle } from "@/lib/platforms";
import { selectedPlats } from "@/lib/prefs";
import { loc, type Lang } from "@/lib/locales";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

type P = { params: Promise<{ lang: string; slug: string }> };

async function provider(ctx: Ctx, slug: string) {
  const p = (await providerList(ctx.region, 1)).find((x) => x.slug === slug);
  if (!p) notFound();
  return p;
}



const money = (n: number, cur: string, lang: Lang) =>
  new Intl.NumberFormat(loc(lang).intl, { style: "currency", currency: cur, maximumFractionDigits: n >= 100 ? 0 : 2 }).format(n);
const iso = (x: Date) => x.toISOString().slice(0, 10);
const Arrow = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>;

export async function loadPlatform({ lang, d, ctx, h }: ScreenBase, params: RouteParams, sp: SearchParams) {
    const slug = params.slug;

  const p = await provider(ctx, params.slug);
  const dev = await deviceId();
  const today = todayISO();
  const [stats, fresh, gone, week, popular, genres, fol, mine, cont, myPlats] = await Promise.all([
    providerStats(ctx, p.id),
    newArrivals(ctx, { limit: 18, providerId: p.id, days: 7 }),
    removedRecently(ctx, 8, 30, p.id),
    episodesThisWeek(ctx, p.id, 8),
    trending(ctx, null, 10, [p.id]),
    providerGenres(ctx, p.id, 8),
    followedIds(dev),
    dev ? myTitlesOn(ctx, dev, p.id) : Promise.resolve([]),
    dev ? continueWatching(ctx, dev, today, 30) : Promise.resolve([]),
    selectedPlats(ctx.region),
  ]);
  const t = d.dt;
  const st = platformStyle(p.name);
  const isMine = myPlats.includes(p.id);
  const price = platformPrice(ctx.region, p.name);
  const going = cont.filter((s) => s.providers.some((x) => x.id === p.id)).slice(0, 3);
  const minutes = mine.reduce((a, s) => a + s.left_min, 0);
  const verdict = price ? worthVerdict(price.price, minutes, price.cinema) : null;
  return { p, dev, stats, fresh, gone, week, popular, genres, fol, mine, t, st, isMine, price, going, minutes, verdict };
}
export type PlatformData = Awaited<ReturnType<typeof loadPlatform>>;
