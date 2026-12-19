import type { Metadata } from "next";
import { page, type LangParams } from "@/lib/page";
import SearchView from "@/screens/search";
import { loadSearch } from "@/screens/search.load";
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { d } = await page(params);
  return { title: d.search.title, robots: { index: false } };
}

export default async function SearchPage({ params, searchParams }: { params: LangParams; searchParams: Promise<{ q?: string }> }) {
  const pc = await page(params);
  return <SearchView {...pc} data={await loadSearch(pc, {}, await searchParams)} />;
}
