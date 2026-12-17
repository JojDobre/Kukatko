import type { Metadata } from "next";
import { page, type LangParams } from "@/lib/page";
import { alternates } from "@/lib/seo";
import HomeView from "@/screens/home";
import { loadHome } from "@/screens/home.load";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { lang } = await page(params);
  return { alternates: alternates(lang, () => "/") };
}

export default async function Home({ params }: { params: LangParams }) {
  const pc = await page(params);
  return <HomeView {...pc} data={await loadHome(pc)} />;
}
