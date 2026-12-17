import type { Metadata } from "next";
import ChartsView from "@/screens/charts";
import { loadCharts } from "@/screens/charts.load";
import { page, type LangParams } from "@/lib/page";
import { alternates } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { lang, d } = await page(params);
  return { title: d.charts.title, description: d.charts.metaDesc, alternates: alternates(lang, () => "/charts") };
}

export default async function Charts({ params }: { params: LangParams }) {
  const pc = await page(params);
  return <ChartsView {...pc} data={await loadCharts(pc)} />;
}
