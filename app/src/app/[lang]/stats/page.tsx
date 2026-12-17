import type { Metadata } from "next";
import { stats } from "@/lib/features";
import { page, type LangParams } from "@/lib/page";
import StatsView from "@/screens/stats";
import { loadStats } from "@/screens/stats.load";
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { d } = await page(params);
  return { title: d.stats.title, robots: { index: false } };
}

/** Ročný súhrn ako farebná karta na zdieľanie; podrobnosti sú na /stats/detail. */
export default async function Stats({ params, searchParams }: { params: LangParams; searchParams: Promise<{ year?: string }> }) {
  const pc = await page(params);
  return <StatsView {...pc} data={await loadStats(pc, {}, await searchParams)} />;
}
