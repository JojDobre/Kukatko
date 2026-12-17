import { texts, type TitleFull } from "@/lib/queries";
import type { SimilarFilter } from "@/lib/detail";
import { dict, fmt } from "@/lib/i18n";
import type { Lang } from "@/lib/locales";
import { alternates } from "@/lib/seo";

export function similarMetadata(t: TitleFull, lang: Lang, filtered = false) {
  const d = dict(lang).similar;
  const name = texts(t, lang).name;
  return {
    title: fmt(t.kind === "movie" ? d.titleMovie : d.titleTv, { name }),
    description: fmt(d.metaDesc, { name }),
    alternates: alternates(lang, (l) => `/${t.kind}/${t.tmdb_id}-${texts(t, l).slug}/similar`),
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

const FILTERS: SimilarFilter[] = ["all", "tv", "movie", "mine"];
export const isSimilarFilter = (s: unknown): s is SimilarFilter => typeof s === "string" && (FILTERS as string[]).includes(s);

