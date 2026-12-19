import { providerList, topRated } from "@/lib/queries";
import { newCounts } from "@/lib/extra";
import { selectedPlats } from "@/lib/prefs";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

/** Platformy: karty vo farbách služieb s novinkami a vejárom plagátov, na konci výber vlastných. */

export async function loadPlatforms({ lang, d, ctx, h }: ScreenBase, params: RouteParams, sp: SearchParams) {
  
  const t = d.platform;
  const [provs, allProvs, mine] = await Promise.all([providerList(ctx.region, 3), providerList(ctx.region, 1), selectedPlats(ctx.region)]);
  const [counts, tops] = await Promise.all([newCounts(ctx.region, provs.map((p) => p.id), 7), Promise.all(provs.map((p) => topRated(ctx, null, 3, [p.id])))]);
  // Moje platformy prvé, potom podľa počtu titulov.
  const order = [...provs.keys()].sort((a, b) => Number(mine.includes(provs[b].id)) - Number(mine.includes(provs[a].id)) || provs[b].count - provs[a].count);
  return { t, provs, allProvs, mine, counts, tops, order };
}
export type PlatformsData = Awaited<ReturnType<typeof loadPlatforms>>;
