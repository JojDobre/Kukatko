import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { providerList, type Ctx } from "@/lib/queries";
import { fmt } from "@/lib/i18n";
import { page } from "@/lib/page";
import { alternates } from "@/lib/seo";
import PlatformView from "@/screens/platform";
import { loadPlatform } from "@/screens/platform.load";
import type { RouteParams } from "@/screens/types";
export const dynamic = "force-dynamic";
type P = { params: Promise<{ lang: string; slug: string }> };

async function provider(ctx: Ctx, slug: string) {
  const p = (await providerList(ctx.region, 1)).find((x) => x.slug === slug);
  if (!p) notFound();
  return p;
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, d, ctx } = await page(params);
  const p = await provider(ctx, (await params).slug);
  return {
    title: fmt(d.platform.metaTitle, { p: p.name }),
    description: fmt(d.platform.metaDesc, { p: p.name }),
    alternates: alternates(lang, () => `/platform/${p.slug}`),
  };
}

export default async function PlatformPage({ params }: P) {
  const pc = await page(params);
  return <PlatformView {...pc} data={await loadPlatform(pc, (await params) as RouteParams, {})} />;
}
