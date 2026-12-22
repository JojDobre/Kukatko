import type { Metadata } from "next";
import { page, type LangParams } from "@/lib/page";
import PlaylistsView from "@/screens/playlists";
import { loadPlaylists } from "@/screens/playlists.load";
export const dynamic = "force-dynamic";

type P = { params: LangParams; searchParams: Promise<Record<string, string | undefined>> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { d } = await page(params);
  return { title: d.pl.title, description: d.pl.intro, robots: { index: false } };
}

export default async function Page({ params, searchParams }: P) {
  const pc = await page(params);
  return <PlaylistsView {...pc} data={await loadPlaylists(pc, {}, await searchParams)} />;
}
