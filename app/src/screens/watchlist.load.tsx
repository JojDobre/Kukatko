import { deviceId } from "@/lib/device";
import { followed, recommended, type Card } from "@/lib/queries";
import { continueWatching } from "@/lib/extra";
import { followedWithUpcoming, hiddenList, myReleases, stats, wantList } from "@/lib/features";
import { addDaysISO, daysUntil, img, todayISO } from "@/lib/format";
import { titleHref } from "@/lib/page";
import { type ManageItem, type ManageTab } from "@/components/watch/WatchManage";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

type SP = Promise<{ edit?: string }>;
const TABS: ManageTab[] = ["tv", "movie", "want", "hidden"];

export async function loadWatchlist({ lang, d, ctx, h }: ScreenBase, params: RouteParams, sp: SearchParams) {
  
  const w = d.watchlist;
  const dev = await deviceId();
  const today = todayISO();
  const [mine, cont, week, want, hid, rec, st, upIds] = await Promise.all([
    dev ? followed(ctx, dev) : Promise.resolve([] as Card[]),
    dev ? continueWatching(ctx, dev, today, 8) : Promise.resolve([]),
    dev ? myReleases(ctx, dev, today, addDaysISO(today, 6), 8) : Promise.resolve([]),
    dev ? wantList(ctx, dev) : Promise.resolve([] as Card[]),
    dev ? hiddenList(ctx, dev) : Promise.resolve([] as Card[]),
    recommended(ctx, dev, 12),
    dev ? stats(dev, lang, new Date().getFullYear()) : Promise.resolve(null),
    dev ? followedWithUpcoming(dev, today) : Promise.resolve(new Set<number>()),
  ]);
  const base = h("/watchlist");
  const tab = TABS.includes(sp.edit as ManageTab) ? (sp.edit as ManageTab) : null;
  const statusLabel = (s: Card) => {
    const x = (s.status ?? "").toLowerCase();
    if (x.includes("ended") || x.includes("cancel")) return w.stEnded;
    if (x.includes("production")) return w.stProd;
    if (x.includes("planned")) return w.stPlanned;
    return w.stReturning;
  };

  // Panel „Čo sledujem“ (otvára ho ceruzka, „Všetko“ pri Chcem vidieť a Skryté tituly).
  const mItem = (s: Card, sub: string): ManageItem => ({ id: s.id, name: s.name, href: titleHref(lang, s), poster: img(s.poster_path, "w185"), sub });
  const typeSub = (s: Card) => [s.kind === "tv" ? d.common.tv : d.common.movie, s.providers[0]?.name ?? (s.kind === "tv" ? statusLabel(s) : s.year)].filter(Boolean).join(" · ");
  const lists: Record<ManageTab, ManageItem[]> = {
    tv: mine.filter((s) => s.kind === "tv").map((s) => mItem(s, typeSub(s))),
    movie: mine.filter((s) => s.kind === "movie").map((s) => mItem(s, typeSub(s))),
    want: want.map((s) => mItem(s, typeSub(s))),
    hidden: hid.map((s) => mItem(s, [s.kind === "tv" ? d.common.tv : d.common.movie, s.year].filter(Boolean).join(" · "))),
  };

  // Nič nesledujem: krátke vysvetlenie a tipy na začiatok.
  if (!mine.length && !want.length && !cont.length) {
    return { early: true as const, w, rec, base, tab, lists };
  }

  const [c0, ...queue] = cont;
  const hero = c0 ? img(c0.backdrop_path, "w1280") ?? img(c0.poster_path, "w780") : null;
  // Čaká na novú sériu: najprv aktívne seriály; ukončené len vtedy, keď aktívnych je málo (v zozname zostávajú).
  const isEnded = (s: Card) => /ended|cancel/i.test(s.status ?? "");
  const waitAll = mine.filter((s) => s.kind === "tv" && (daysUntil(s.next_air_date) ?? -1) < 0 && !upIds.has(s.id));
  const active = waitAll.filter((s) => !isEnded(s));
  const waiting = active.length >= 6 ? active : [...active, ...waitAll.filter(isEnded)];
  const fan = [...want, ...rec].filter((s) => s.poster_path).slice(0, 3);
  const nowM = new Date().getMonth() + 1;
  const spark = Array.from({ length: 6 }, (_, i) => nowM - 5 + i).map((m) => (m > 0 ? st?.months.find((x) => x.month === m)?.n ?? 0 : 0));
  const sMax = Math.max(1, ...spark);
  return { early: false as const, c0, queue, w, mine, week, want, hid, st, base, tab, lists, hero, waiting, fan, spark, sMax };
}
export type WatchlistData = Awaited<ReturnType<typeof loadWatchlist>>;
