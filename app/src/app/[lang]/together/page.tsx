import type { Metadata } from "next";
import { page, type LangParams } from "@/lib/page";
import TogetherView from "@/screens/together";
import { loadTogether } from "@/screens/together.load";
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { d } = await page(params);
  return { title: d.together.title, robots: { index: false } };
}

type P = { name: string | null; picture: string | null } | null;

export default async function Together({ params, searchParams }: { params: LangParams; searchParams: Promise<{ code?: string; kind?: string }> }) {
  const pc = await page(params);
  return <TogetherView {...pc} data={await loadTogether(pc, {}, await searchParams)} />;
}
