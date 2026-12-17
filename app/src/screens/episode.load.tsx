import { userRegion } from "@/lib/prefs";
import { permanentRedirect } from "next/navigation";
import { deviceId } from "@/lib/device";
import { episodesFor, myEpisodeState, reviewsFor } from "@/lib/extra";
import { ratingHistogram } from "@/lib/detail";
import { selectedPlats } from "@/lib/prefs";
import { texts } from "@/lib/queries";
import { img, todayISO } from "@/lib/format";
import { fmt } from "@/lib/i18n";
import { ALL_LOCALES, regionTz } from "@/lib/locales";
import { titleHref } from "@/lib/page";
import { SITE_URL } from "@/lib/site";
import { loadEpisode } from "@/app/[lang]/tv/[slug]/season/[season]/episode/[episode]/data";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

const pick = (m: Record<string, string>, lang: string) => m[lang] ?? m.en ?? null;





/** Zostávajúci čas do vydania (deň vydania o polnoci v časovom pásme krajiny). */
function countdown(dateISO: string, tz: string) {
  const offset = (() => {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longOffset" }).formatToParts(new Date(dateISO + "T00:00:00Z")).find((x) => x.type === "timeZoneName")?.value ?? "GMT";
    const m = p.match(/GMT([+-])(\d{2}):?(\d{2})?/);
    return m ? (m[1] === "+" ? 1 : -1) * (Number(m[2]) * 60 + Number(m[3] ?? 0)) : 0;
  })();
  const ms = Date.parse(dateISO + "T00:00:00Z") - offset * 60000 - Date.now();
  if (ms <= 0) return null;
  const mins = Math.floor(ms / 60000);
  return { d: Math.floor(mins / 1440), h: Math.floor((mins % 1440) / 60), m: mins % 60 };
}

export async function loadEpisodeScreen({ lang, d, ctx, h }: ScreenBase, params: RouteParams, sp: SearchParams) {
  
  const { t, e, season, episode, slug } = await loadEpisode(Promise.resolve({ ...params, lang }) as never);
  const tx = texts(t, lang);
  const showHref = titleHref(lang, { kind: "tv", tmdb_id: t.tmdb_id, slug: tx.slug });
  if (slug !== `${t.tmdb_id}-${tx.slug}`) permanentRedirect(`${showHref}/season/${season}/episode/${episode}`);

  const dev = await deviceId();
  const region = await userRegion(lang);
  const [mine, reviews, seasonEps, hist, plats] = await Promise.all([
    myEpisodeState(dev, t.id, season, episode), reviewsFor(t.id, dev, 30, season, episode), episodesFor(t.id, lang, dev),
    ratingHistogram(t.id, season, episode), selectedPlats(region),
  ]);
  const today = todayISO();
  const aired = !!e.air_date && e.air_date <= today;
  const name = pick(e.names, lang) ?? fmt(d.episode.episode, { n: episode });
  const overview = pick(e.overviews, lang);
  const userPct = e.user_count >= 3 && e.user_avg != null ? Math.round(e.user_avg * 10) : null;
  const tmdbPct = e.tmdb_votes >= 5 && e.tmdb_rating != null ? Math.round(e.tmdb_rating * 10) : null;
  const score = userPct ?? tmdbPct;
  const still = img(e.still_path, "w1280") ?? img(t.backdrop_path, "w1280");
  const providers = t.providers[region] ?? [];
  const mainP = [...providers].sort((a, b) => Number(plats.includes(b.id)) - Number(plats.includes(a.id)))[0];
  const epHref = (s: number, n: number) => `${showHref}/season/${s}/episode/${n}`;
  const inSeason = seasonEps.filter((x) => x.season === season);
  // Pás epizód: aktuálna druhá zľava (jedna predchádzajúca je vidno), potom ďalšie.
  const ci = inSeason.findIndex((x) => x.episode === episode);
  const strip = ci >= 0 ? inSeason.slice(Math.max(0, ci - 1), Math.max(0, ci - 1) + 12) : inSeason.slice(0, 12);
  const mineReview = reviews.find((r) => r.mine) ?? null;
  const toRow = (r: (typeof reviews)[number]) => ({ id: r.id, nickname: r.nickname, body: r.body, rating: r.rating, mine: r.mine, status: r.status,
    date: r.created_at.toLocaleDateString(ALL_LOCALES[lang].intl, { day: "numeric", month: "long", year: "numeric" }) });
  const others = reviews.filter((r) => !r.mine).map(toRow);
  const visible = reviews.filter((r) => r.status === "visible").length;
  const total = Math.max(e.user_count, hist.reduce((a, b) => a + b, 0));
  const avg = total ? e.user_avg ?? hist.reduce((a, n, i) => a + n * (i + 1), 0) / total : null;
  const left = e.air_date && !aired ? countdown(e.air_date, regionTz(region)) : null;

  const ld = {
    "@context": "https://schema.org", "@type": "TVEpisode", name, episodeNumber: episode, description: overview ?? undefined,
    datePublished: e.air_date ?? undefined, image: img(e.still_path, "w780") ?? undefined, inLanguage: lang,
    url: `${SITE_URL}${epHref(season, episode)}`,
    partOfSeason: { "@type": "TVSeason", seasonNumber: season },
    partOfSeries: { "@type": "TVSeries", name: tx.name, url: `${SITE_URL}${showHref}` },
    director: e.directors.map((n) => ({ "@type": "Person", name: n })),
    aggregateRating: e.tmdb_votes >= 5 && e.tmdb_rating ? { "@type": "AggregateRating", ratingValue: e.tmdb_rating, bestRating: 10, ratingCount: e.tmdb_votes } : undefined,
  };
  return { t, e, season, episode, tx, showHref, region, mine, reviews, hist, plats, today, aired, name, overview, userPct, score, still, mainP, strip, mineReview, others, visible, total, avg, left, ld };
}
export type EpisodeScreenData = Awaited<ReturnType<typeof loadEpisodeScreen>>;
