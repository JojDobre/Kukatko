import { chartList, daysOnTop } from "@/lib/chartdata";
import { providerList } from "@/lib/queries";
import type { ScreenBase } from "./types";

export async function loadCharts({ ctx }: ScreenBase) {
  const none = { providers: [] as number[] };
  const [trend, tv, movies, week, fresh, gone, provs] = await Promise.all([
    chartList(ctx, "trending", { ...none, limit: 11 }),
    chartList(ctx, "best-tv", { ...none, limit: 10 }),
    chartList(ctx, "best-movies", { ...none, limit: 10 }),
    chartList(ctx, "this-week", { ...none, limit: 3 }),
    chartList(ctx, "new", { ...none, limit: 3 }),
    chartList(ctx, "leaving", { ...none, limit: 3 }),
    providerList(ctx.region, 3),
  ]);
  const top = trend[0] ?? null;
  const days = top ? await daysOnTop(ctx.region, "trending", top.id) : 0;
  return { trend, tv, movies, week, fresh, gone, provs: provs.slice(0, 3), top, days };
}
export type ChartsData = Awaited<ReturnType<typeof loadCharts>>;
