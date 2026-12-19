import type { Metadata } from "next";
import { pick } from "@/lib/features";
import { page, type LangParams } from "@/lib/page";
import { alternates } from "@/lib/seo";
import PickView from "@/screens/pick";
import { loadPick } from "@/screens/pick.load";
export const dynamic = "force-dynamic";
type SP = Promise<{ mood?: string; kind?: string; time?: string; seed?: string; edit?: string }>;

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { lang, d } = await page(params);
  return { title: d.pick.title, description: d.pick.metaDesc, alternates: alternates(lang, () => "/pick") };
}

export default async function Pick({ params, searchParams }: { params: LangParams; searchParams: SP }) {
  const pc = await page(params);
  return <PickView {...pc} data={await loadPick(pc, {}, await searchParams)} />;
}
