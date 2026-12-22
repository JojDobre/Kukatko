import type { Metadata } from "next";
import { page } from "@/lib/page";
import PlaylistView from "@/screens/playlist";
import { loadPlaylist } from "@/screens/playlist.load";
export const dynamic = "force-dynamic";

type P = { params: Promise<{ lang: string; id: string }>; searchParams: Promise<Record<string, string | undefined>> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { d } = await page(params);
  return { title: d.pl.title, robots: { index: false } };
}

export default async function Page({ params }: P) {
  const pc = await page(params);
  return <PlaylistView {...pc} data={await loadPlaylist(pc, await params)} />;
}
