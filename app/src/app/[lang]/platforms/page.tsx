import type { Metadata } from "next";
import { page, type LangParams } from "@/lib/page";
import { alternates } from "@/lib/seo";
import PlatformsView from "@/screens/platforms";
import { loadPlatforms } from "@/screens/platforms.load";
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { lang, d } = await page(params);
  return { title: d.platform.all, description: d.platform.allIntro, alternates: alternates(lang, () => "/platforms") };
}

/** Platformy: karty vo farbách služieb s novinkami a vejárom plagátov, na konci výber vlastných. */
export default async function Platforms({ params }: { params: LangParams }) {
  const pc = await page(params);
  return <PlatformsView {...pc} data={await loadPlatforms(pc, {}, {})} />;
}
