import type { Metadata } from "next";
import { page, type LangParams } from "@/lib/page";
import { alternates } from "@/lib/seo";
import SagasView from "@/screens/sagas";
import { loadSagas } from "@/screens/sagas.load";
export const dynamic = "force-dynamic";

type P = { params: LangParams; searchParams: Promise<Record<string, string | undefined>> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, d } = await page(params);
  return { title: d.saga.title, description: d.saga.sub, alternates: alternates(lang, () => "/sagas") };
}

export default async function Page({ params, searchParams }: P) {
  const pc = await page(params);
  return <SagasView {...pc} data={await loadSagas(pc, {}, await searchParams)} />;
}
