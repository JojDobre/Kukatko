import type { Metadata } from "next";
import { page, type LangParams } from "@/lib/page";
import AlbumView from "@/screens/album";
import { loadAlbum } from "@/screens/album.load";
export const dynamic = "force-dynamic";

type P = { params: LangParams; searchParams: Promise<Record<string, string | undefined>> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { d } = await page(params);
  return { title: d.album.title, robots: { index: false } };
}

export default async function Page({ params, searchParams }: P) {
  const pc = await page(params);
  return <AlbumView {...pc} data={await loadAlbum(pc, {}, await searchParams)} />;
}
