import type { Metadata } from "next";
import Link from "next/link";
import { userRegion } from "@/lib/prefs";
import { permanentRedirect } from "next/navigation";
import { deviceId } from "@/lib/device";
import { episodesFor, myEpisodeState, reviewsFor } from "@/lib/extra";
import { ratingHistogram } from "@/lib/detail";
import { selectedPlats } from "@/lib/prefs";
import { texts } from "@/lib/queries";
import { epCode, fmtDate, img, todayISO } from "@/lib/format";
import { fmt } from "@/lib/i18n";
import { ALL_LOCALES, regionTz } from "@/lib/locales";
import { page, personHref, titleHref } from "@/lib/page";
import { alternates } from "@/lib/seo";
import { SITE, SITE_URL } from "@/lib/site";
import { Fallback } from "@/components/Poster";
import Rate from "@/components/Rate";
import Reviews from "@/components/Reviews";
import EpisodeWatched from "@/components/EpisodeWatched";
import { RatingBox, WhereTile } from "@/components/detail/Blocks";
import { ShareBtn } from "@/components/detail/HeroActions";
import Clamp, { Spoiler } from "@/components/detail/Clamp";
import AddToCal from "@/components/detail/AddToCal";
import { Back, Check, Clock, Star } from "@/components/icons";
import { loadEpisode, type EpParams } from "./data";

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
  const { lang, d } = await page(params);
  const { t, e, season, episode, slug } = await loadEpisode(params);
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
  const longDate = (x: string) => fmtDate(x, lang, { day: "numeric", month: "numeric", year: "numeric" });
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
  const reviewList = <Reviews titleId={t.id} season={season} episode={episode} reviews={others} mine={mineReview ? toRow(mineReview) : null} />;

  return (
    <div className="bento detail">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <section className="dhero2 ep w4">
        <Fallback id={t.id + season * 31 + episode} />
        {still && <img className="bd" src={still} alt="" fetchPriority="high" />}
        <div className="hacts">
          {aired && <EpisodeWatched key={String(mine.watched)} titleId={t.id} season={season} episode={episode} initial={mine.watched} disabled={false} variant="glass" />}
          <ShareBtn title={`${tx.name} ${epCode(season, episode)}: ${name}`} />
        </div>
        <div className="htext">
          <Link href={showHref} className="hlink"><Back />{tx.name}</Link>
          <div className="hbadges" style={{ marginTop: 10 }}>
            <span className="kind mono">S{String(season).padStart(2, "0")} · E{String(episode).padStart(2, "0")}</span>
            {score != null && <span className="avgb"><Star />{score}% <small>{d.dt.avg}</small></span>}
          </div>
          <h1>{name}</h1>
          <p className="meta">
            {[e.air_date ? fmtDate(e.air_date, lang, { day: "numeric", month: "long", year: "numeric" }) : null, e.runtime ? fmt(d.common.min, { n: e.runtime }) : null].filter(Boolean).join(" · ")}
          </p>
          {left && (
            <div className="when" style={{ marginTop: 14 }} aria-label={d.dt.airsIn}>
              <div><b>{left.d}</b><small>{d.dt.unit.d}</small></div>
              <div><b>{left.h}</b><small>{d.dt.unit.h}</small></div>
              <div><b>{left.m}</b><small>{d.dt.unit.m}</small></div>
            </div>
          )}
        </div>
      </section>

      <div className="tile w4 rline">
        <span className="rcell"><b className="mono">{e.tmdb_rating != null && e.tmdb_votes ? e.tmdb_rating.toFixed(1) : "–"}</b><small>TMDB</small></span>
        <span className="rcell"><b className="mono">{userPct != null ? `${userPct}%` : "–"}</b><small>{SITE}</small></span>
        <Link className="rcell" href={showHref}><b className="mono">{t.score != null ? `${t.score}%` : "–"}</b><small>{d.common.tv}</small></Link>
      </div>

      {aired && mine.watched && (
        <div className="tile w4 seenbox">
          <p className="seenline"><Check />{mine.watched_at ? fmt(d.dt.seenDate, { date: mine.watched_at.toLocaleDateString(ALL_LOCALES[lang].intl, { day: "numeric", month: "numeric" }) }) : d.episode.watched}</p>
          <b>{d.dt.howWas}</b>
          <Rate titleId={t.id} initial={mine.rating} endpoint="/api/rate-episode" extra={{ season, episode }} />
        </div>
      )}
      {aired && !mine.watched && (
        <div className="tile w4 plain"><EpisodeWatched titleId={t.id} season={season} episode={episode} initial={false} disabled={false} variant="wide" /></div>
      )}
      {!aired && e.air_date && (
        <div className="tile w4 upbox">
          <p><Clock /><b>{mainP ? fmt(d.dt.airsOn, { p: mainP.name, date: longDate(e.air_date) }) : fmt(d.dt.airs, { date: longDate(e.air_date) })}</b></p>
          <AddToCal title={`${tx.name} ${epCode(season, episode)}${name ? `: ${name}` : ""}`} date={e.air_date} url={`${SITE_URL}${epHref(season, episode)}`} />
        </div>
      )}

      <div className="tile w2">
        {overview ? <Clamp text={overview} /> : <p className="prose muted">{d.episode.noOverview}</p>}
      </div>

      <WhereTile {...{ t, d, lang, region, plats }} />

      {aired && (
        <RatingBox {...{ d, lang, hist, total, avg }}>
          {!mine.watched && <>
            <span className="lbl"><span><Star /> {d.episode.yourRating}</span></span>
            <Rate titleId={t.id} initial={mine.rating} endpoint="/api/rate-episode" extra={{ season, episode }} />
          </>}
        </RatingBox>
      )}

      {(e.directors.length > 0 || e.writers.length > 0) && (
        <div className="tile w2">
          <span className="lbl">{d.dt.epCreators}</span>
          <div className="crew">
            {e.directors.length > 0 && <span><b>{e.directors.join(", ")}</b><span className="muted"> · {d.dt.jobs.Director}</span></span>}
            {e.writers.length > 0 && <span><b>{e.writers.join(", ")}</b><span className="muted"> · {d.dt.jobs.Writer}</span></span>}
          </div>
        </div>
      )}

      {e.guests.length > 0 && (
        <div className="tile w4">
          <span className="lbl"><span>{d.episode.guests}</span><span>{e.guests.length}</span></span>
          <div className="castg">
            {e.guests.map((g) => (
              <Link key={`${g.id}-${g.name}`} href={personHref(lang, { id: g.id })} className="cperson">
                {g.profile_path ? <img src={img(g.profile_path, "w185")!} alt="" loading="lazy" /> : <span className="avx">{g.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>}
                <b>{g.name}</b>{g.character && <small>{g.character}</small>}
              </Link>
            ))}
          </div>
        </div>
      )}

      {aired && (
        <div className="tile w4">
          <span className="lbl"><span>{d.episode.reviews}</span><span>{visible}</span></span>
          {mine.watched || (!others.length) ? reviewList : <Spoiler>{reviewList}</Spoiler>}
        </div>
      )}

      {strip.length > 1 && (
        <div className="tile w4">
          <span className="lbl"><span>{fmt(d.episode.season, { n: season })}</span><Link href={`${showHref}?tab=episodes`} className="link">{d.dt.episodes}</Link></span>
          <div className="epstrip2">
            {strip.map((x) => {
              const up = !x.air_date || x.air_date > today;
              const cur = x.episode === episode;
              return (
                <Link key={x.episode} href={epHref(x.season, x.episode)} className={`ep2${cur ? " cur" : ""}${x.watched ? " seen" : ""}`} aria-current={cur ? "page" : undefined}>
                  <span className="ep2img">
                    {x.still_path ? <img src={img(x.still_path, "w185")!} alt="" loading="lazy" /> : <Fallback id={t.id + x.season * 31 + x.episode} />}
                    {x.watched && <i className="ep2ck"><Check /></i>}
                    {cur ? <em>{d.dt.now}</em> : up ? <em className="soon">{d.dt.soon}</em> : null}
                  </span>
                  <span className="mono muted small">E{String(x.episode).padStart(2, "0")}{x.score != null ? ` · ${x.score}%` : ""}</span>
                  <span className="small">{x.name ?? `E${x.episode}`}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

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
