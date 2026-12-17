import type { Metadata } from "next";
import { fmt } from "@/lib/i18n";
import { page, type LangParams } from "@/lib/page";
import { alternates } from "@/lib/seo";
import { SITE } from "@/lib/site";
import AboutView from "@/screens/about";
import { loadAbout } from "@/screens/about.load";
export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { lang, d } = await page(params);
  return { title: d.footer.about, description: fmt(d.about.intro, { site: SITE }), alternates: alternates(lang, () => "/about") };
}

export default async function About({ params }: { params: LangParams }) {
  const pc = await page(params);
  return <AboutView {...pc} data={await loadAbout(pc, {}, {})} />;
}
