import type { Metadata } from "next";
import { isKind } from "@/lib/queries";
import { page, type LangParams } from "@/lib/page";
import { alternates } from "@/lib/seo";
import CatalogView from "@/screens/catalog";
import { loadCatalog } from "@/screens/catalog.load";
export const dynamic = "force-dynamic";
type SP = Promise<{ kind?: string; sort?: string; genre?: string; page?: string; year?: string; runtime?: string; score?: string; lang?: string; all?: string; view?: string; p?: string }>;

export async function generateMetadata({ params, searchParams }: { params: LangParams; searchParams: SP }): Promise<Metadata> {
  const { lang, d } = await page(params);
  const sp = await searchParams;
  const k = isKind(sp.kind) ? sp.kind : "all";
  return {
    title: k === "movie" ? `${d.common.movies}: ${d.catalog.title}` : k === "tv" ? `${d.common.tvs}: ${d.catalog.title}` : d.catalog.metaTitle,
    description: d.catalog.metaDesc,
    alternates: alternates(lang, () => `/catalog${k !== "all" ? `?kind=${k}` : ""}`),
    robots: sp.p || sp.genre || sp.sort || sp.page || sp.year || sp.runtime || sp.score || sp.lang ? { index: false, follow: true } : undefined,
  };
}

export default async function Catalog({ params, searchParams }: { params: LangParams; searchParams: SP }) {
  const pc = await page(params);
  return <CatalogView {...pc} data={await loadCatalog(pc, {}, await searchParams)} />;
}
