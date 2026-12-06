import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { page } from "@/lib/page";
import { texts } from "@/lib/queries";
import { loadTitle } from "@/components/TitlePage";
import SimilarPage, { isSimilarFilter, similarMetadata } from "@/components/SimilarPage";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ lang: string; slug: string }>; searchParams: Promise<{ f?: string }> };

export async function generateMetadata({ params, searchParams }: P): Promise<Metadata> {
  const { lang } = await page(params);
  return similarMetadata(await loadTitle("movie", (await params).slug), lang, !!(await searchParams).f);
}

export default async function Page({ params, searchParams }: P) {
  const { lang, h } = await page(params);
  const { slug } = await params;
  const t = await loadTitle("movie", slug);
  const good = `${t.tmdb_id}-${texts(t, lang).slug}`;
  if (slug !== good) permanentRedirect(h(`/movie/${good}/similar`));
  const f = (await searchParams).f;
  return <SimilarPage t={t} lang={lang} filter={isSimilarFilter(f) ? f : "all"} />;
}
