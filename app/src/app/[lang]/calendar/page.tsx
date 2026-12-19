import type { Metadata } from "next";
import { calendar } from "@/lib/features";
import { page, type LangParams } from "@/lib/page";
import { alternates } from "@/lib/seo";
import CalendarView from "@/screens/calendar";
import { loadCalendar } from "@/screens/calendar.load";
export const dynamic = "force-dynamic";
type SP = Promise<{ month?: string; mine?: string; k?: string; p?: string; g?: string; pr?: string }>;

export async function generateMetadata({ params, searchParams }: { params: LangParams; searchParams: SP }): Promise<Metadata> {
  const { lang, d } = await page(params);
  return {
    title: d.calendar.title, description: d.calendar.metaDesc, alternates: alternates(lang, () => "/calendar"),
    robots: Object.keys(await searchParams).length ? { index: false, follow: true } : undefined,
  };
}

export default async function CalendarPage({ params, searchParams }: { params: LangParams; searchParams: SP }) {
  const pc = await page(params);
  return <CalendarView {...pc} data={await loadCalendar(pc, {}, await searchParams)} />;
}
