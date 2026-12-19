import { deviceId } from "@/lib/device";
import { stats } from "@/lib/features";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

const num = (n: number, lang: string) => n.toLocaleString(lang, { maximumFractionDigits: 1 });

/** Ročný súhrn ako farebná karta na zdieľanie; podrobnosti sú na /stats/detail. */

export async function loadStats({ lang, d, ctx, h }: ScreenBase, params: RouteParams, sp: SearchParams) {
  
  const st = d.stats;
  const now = new Date().getFullYear();
  const year = Number(sp.year) || now;
  const dev = await deviceId();
  const [s, prev] = dev ? await Promise.all([stats(dev, lang, year, ctx.region), stats(dev, lang, year - 1, ctx.region)]) : [null, null];
  const empty = !s || (s.episodes + s.movies + s.rated === 0);
  const diff = s && prev ? Math.round((s.hours - prev.hours) * 10) / 10 : 0;
  return { st, now, year, s, prev, empty, diff };
}
export type StatsData = Awaited<ReturnType<typeof loadStats>>;
