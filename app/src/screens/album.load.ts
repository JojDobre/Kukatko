import { albumCards, awardCards, treasureHunt } from "@/lib/album";
import { deviceId } from "@/lib/device";
import { followedIds } from "@/lib/queries";
import { selectedPlats } from "@/lib/prefs";
import { sagasStarted, seenProgress } from "@/lib/sagas";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

export async function loadAlbum({ lang, ctx }: ScreenBase, _p: RouteParams, _sp: SearchParams) {
  const dev = await deviceId();
  // Doplní karty za to, čo pribudlo mimo tlačidla (import, zlúčenie zariadení).
  if (dev) await awardCards(dev).catch((e) => console.error("album", e));
  const [cards, prog, plats, fol] = await Promise.all([dev ? albumCards(dev, lang) : [], seenProgress(dev), selectedPlats(ctx.region), followedIds(dev)]);
  const [sets, hunt] = await Promise.all([sagasStarted(lang, prog, 8), treasureHunt(ctx, dev, plats, 12)]);
  return { cards, sets, hunt, fol };
}
export type AlbumData = Awaited<ReturnType<typeof loadAlbum>>;
