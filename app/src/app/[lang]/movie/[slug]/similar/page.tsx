import type { Metadata } from "next";
import { page } from "@/lib/page";
import { loadTitle } from "@/lib/title";
import { similarMetadata } from "@/lib/similar";
import SimilarView from "@/screens/similar";
import { loadSimilar } from "@/screens/similar.load";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ lang: string; slug: string }>; searchParams: Promise<{ f?: string }> };

export async function generateMetadata({ params, searchParams }: P): Promise<Metadata> {
  const { lang } = await page(params);
  return similarMetadata(await loadTitle("movie", (await params).slug), lang, !!(await searchParams).f);
}

export default async function Page({ params, searchParams }: P) {
  const pc = await page(params);
  return <SimilarView {...pc} data={await loadSimilar(pc, { kind: "movie", slug: (await params).slug }, await searchParams)} />;
}
