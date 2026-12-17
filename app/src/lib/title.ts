import { notFound } from "next/navigation";
import { getTitle, texts, type TitleFull } from "@/lib/queries";
import { isTab } from "@/lib/detail";
import { dict, fmt } from "@/lib/i18n";
import { ALL_LOCALES, type Lang } from "@/lib/locales";
import { alternates } from "@/lib/seo";
import type { Kind } from "@/lib/tmdb";

const idOf = (slug: string) => Number(slug.split("-")[0]) || 0;

export async function loadTitle(kind: Kind, slug: string) {
  const t = await getTitle(kind, idOf(slug));
  if (!t) notFound();
  return t;
}

export async function titleMetadata(t: TitleFull, lang: Lang, tab?: string) {
  const d = dict(lang);
  const tx = texts(t, lang);
  const region = ALL_LOCALES[lang].region;
  const where = (t.providers[region] ?? []).map((p) => p.name).join(", ");
  const desc = `${where ? fmt(d.title.metaWhere, { name: tx.name, where }) + " " : ""}${tx.overview ?? ""}`.slice(0, 158);
  const sub = isTab(tab) && tab !== "overview" ? (d.dt.tabs as Record<string, string>)[tab] : null;
  return {
    title: (sub ? `${tx.name}: ${sub}` : fmt(d.title.metaTitle, { name: tx.name, year: t.year ?? "" }).replace(" ()", "")),
    description: desc,
    alternates: alternates(lang, (l) => `/${t.kind}/${t.tmdb_id}-${texts(t, l).slug}`),
    openGraph: { title: tx.name, description: desc, type: t.kind === "movie" ? "video.movie" as const : "video.tv_show" as const },
    // Karty sú len iný pohľad na tú istú stránku: indexujeme Prehľad.
    robots: sub ? { index: false, follow: true } : undefined,
  };
}

