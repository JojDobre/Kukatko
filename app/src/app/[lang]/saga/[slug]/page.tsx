import type { Metadata } from "next";
import { page } from "@/lib/page";
import { alternates } from "@/lib/seo";
import { fmt } from "@/lib/i18n";
import { getSaga, sagaPath } from "@/lib/sagas";
import SagaView from "@/screens/saga";
import { loadSaga } from "@/screens/saga.load";
export const dynamic = "force-dynamic";

type P = { params: Promise<{ lang: string; slug: string }>; searchParams: Promise<Record<string, string | undefined>> };
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, d } = await page(params);
  const s = await getSaga(decodeURIComponent((await params).slug), lang);
  if (!s) return {};
  const v = { name: s.name, n: s.parts.length };
  return { title: fmt(d.saga.metaTitle, v), description: fmt(d.saga.metaDesc, v), alternates: alternates(lang, () => sagaPath(s)) };
}

export default async function Page({ params, searchParams }: P) {
  const pc = await page(params);
  return <SagaView {...pc} data={await loadSaga(pc, await params, await searchParams)} />;
}
