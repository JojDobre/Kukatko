import type { Metadata } from "next";
import { page, type LangParams } from "@/lib/page";
import { type ManageTab } from "@/components/watch/WatchManage";
import WatchlistView from "@/screens/watchlist";
import { loadWatchlist } from "@/screens/watchlist.load";
export const dynamic = "force-dynamic";
type SP = Promise<{ edit?: string }>;
const TABS: ManageTab[] = ["tv", "movie", "want", "hidden"];

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { d } = await page(params);
  return { title: d.watchlist.metaTitle, robots: { index: false } };
}

export default async function Watchlist({ params, searchParams }: { params: LangParams; searchParams: SP }) {
  const pc = await page(params);
  return <WatchlistView {...pc} data={await loadWatchlist(pc, {}, await searchParams)} />;
}
