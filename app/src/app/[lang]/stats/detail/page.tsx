import type { Metadata } from "next";
import { page, type LangParams } from "@/lib/page";
import StatsDetailView from "@/screens/statsDetail";
import { loadStatsDetail } from "@/screens/statsDetail.load";
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { d } = await page(params);
  return { title: d.stats.detail, robots: { index: false } };
}

/** Podrobné štatistiky: čísla, mesiace, dni v týždni, platformy, žánre a najlepšie hodnotené. */
export default async function StatsDetail({ params, searchParams }: { params: LangParams; searchParams: Promise<{ year?: string }> }) {
  const pc = await page(params);
  return <StatsDetailView {...pc} data={await loadStatsDetail(pc, {}, await searchParams)} />;
}
