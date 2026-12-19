import type { Metadata } from "next";
import { texts } from "@/lib/queries";
import { epCode } from "@/lib/format";
import { fmt } from "@/lib/i18n";
import { page } from "@/lib/page";
import { alternates } from "@/lib/seo";
import { loadEpisode, type EpParams } from "@/app/[lang]/tv/[slug]/season/[season]/episode/[episode]/data";
import EpisodeScreenView from "@/screens/episode";
import { loadEpisodeScreen } from "@/screens/episode.load";
export const dynamic = "force-dynamic";

const pick = (m: Record<string, string>, lang: string) => m[lang] ?? m.en ?? null;

export async function generateMetadata({ params }: { params: EpParams }): Promise<Metadata> {
  const { lang, d } = await page(params);
  const { t, e, season, episode } = await loadEpisode(params);
  const show = texts(t, lang).name;
  const name = pick(e.names, lang) ?? fmt(d.episode.episode, { n: episode });
  const overview = pick(e.overviews, lang);
  return {
    title: fmt(d.episode.metaTitle, { show, code: epCode(season, episode), name }),
    description: (overview ?? fmt(d.episode.metaDesc, { show, season, episode, name })).slice(0, 158),
    alternates: alternates(lang, (l) => `/tv/${t.tmdb_id}-${texts(t, l).slug}/season/${season}/episode/${episode}`),
    openGraph: { type: "video.episode" },
  };
}

export default async function EpisodePage({ params }: { params: EpParams }) {
  const pc = await page(params);
  return <EpisodeScreenView {...pc} data={await loadEpisodeScreen(pc, {}, {})} />;
}
