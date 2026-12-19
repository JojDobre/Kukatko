import type { Metadata } from "next";
import { fmt } from "@/lib/i18n";
import { regionName } from "@/lib/locales";
import { page, type LangParams } from "@/lib/page";
import { alternates } from "@/lib/seo";
import TvProgramView from "@/screens/tvProgram";
import { loadTvProgram } from "@/screens/tvProgram.load";
export const dynamic = "force-dynamic";
type SP = Promise<{ day?: string; kind?: string; sort?: string; ch?: string }>;

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { lang, d, ctx } = await page(params);
  return { title: d.tvguide.metaTitle, description: fmt(d.tvguide.intro, { region: regionName(ctx.region, lang) }), alternates: alternates(lang, () => "/tv-program") };
}

/** TV program: tip na večer, čo práve beží a celý deň po blokoch s filtrami ako v katalógu. */
export default async function TvProgram({ params, searchParams }: { params: LangParams; searchParams: SP }) {
  const pc = await page(params);
  return <TvProgramView {...pc} data={await loadTvProgram(pc, {}, await searchParams)} />;
}
