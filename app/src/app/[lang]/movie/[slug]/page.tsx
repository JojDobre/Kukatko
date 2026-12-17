import type { Metadata } from "next";
import { page } from "@/lib/page";
import { loadTitle, titleMetadata } from "@/lib/title";
import TitleView from "@/screens/title";
import { loadTitleScreen } from "@/screens/title.load";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ lang: string; slug: string }>; searchParams: Promise<{ tab?: string }> };

export async function generateMetadata({ params, searchParams }: P): Promise<Metadata> {
  const { lang } = await page(params);
  return titleMetadata(await loadTitle("movie", (await params).slug), lang, (await searchParams).tab);
}

export default async function Page({ params, searchParams }: P) {
  const pc = await page(params);
  return <TitleView {...pc} data={await loadTitleScreen(pc, { kind: "movie", slug: (await params).slug }, await searchParams)} />;
}
