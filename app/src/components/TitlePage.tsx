import Link from "next/link";
import { after } from "next/server";
import { selectedPlats, userRegion } from "@/lib/prefs";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { deviceId, isPremium } from "@/lib/device";
import { followedIds, genreNames, getTitle, myRating, texts, type Card, type TitleFull } from "@/lib/queries";
import { episodesFor, reviewsFor } from "@/lib/extra";
import { idSet } from "@/lib/features";
import { castElsewhere, collectionParts, isFavorite, isTab, ratingHistogram, sameCreators, similarTo, watchedState, type DetailTab } from "@/lib/detail";
import { daysUntil, epCode, fmtDate, img, rel, todayISO } from "@/lib/format";
import { dict, fmt, plural, type Dict } from "@/lib/i18n";
import { ALL_LOCALES, href, type Lang } from "@/lib/locales";
import { tvForTitle } from "@/lib/tvguide";
import { platformStyle } from "@/lib/platforms";
import { personHref, titleHref } from "@/lib/links";
import { SITE, SITE_URL } from "@/lib/site";
import { alternates } from "@/lib/seo";
import { syncAllSeasonsOnce } from "@/lib/sync";
import { tmdbConfigured, type Kind } from "@/lib/tmdb";
import Poster, { Fallback, followHint, Thumb } from "./Poster";
import Rate from "./Rate";
import AdSlot from "./AdSlot";
import Episodes from "./Episodes";
import Reviews from "./Reviews";
import TitleActions from "./TitleActions";
import HeroActions, { WatchProgress } from "./detail/HeroActions";
import Clamp from "./detail/Clamp";
import { jobsText, RatingBox, WhereTile } from "./detail/Blocks";
import { Clock, Play, Star } from "./icons";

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

/** Stav seriálu do riadku pod popisom. */
function statusOf(t: TitleFull, d: Dict, today: string): { text: string; tone: "good" | "mid" | "low" } | null {
  const s = d.dt.st;
  if (t.kind === "movie") {
    if (t.release_date && t.release_date > today) return { text: s.upcoming, tone: "mid" };
    return t.status ? { text: s.released, tone: "good" } : null;
  }
  if (t.status === "Ended") return { text: s.ended, tone: "low" };
  if (t.status === "Canceled") return { text: s.canceled, tone: "low" };
  if (t.status === "In Production" || t.status === "Planned" || t.status === "Post Production") return { text: s.production, tone: "mid" };
  if (t.next_air_date && t.next_air_date >= today) return { text: s.running, tone: "good" };
  if (t.status === "Returning Series") return { text: s.waiting, tone: "mid" };
  return null;
}

export default async function TitlePage({ t, lang, slug, tab }: { t: TitleFull; lang: Lang; slug: string; tab?: string }) {
  const d = dict(lang);
  const tx = texts(t, lang);
  const base = titleHref(lang, { kind: t.kind, tmdb_id: t.tmdb_id, slug: tx.slug });
  const tabs: DetailTab[] = t.kind === "tv" ? ["overview", "episodes", "cast", "reviews", "related"] : ["overview", "cast", "reviews", "related"];
  const cur: DetailTab = isTab(tab) && tabs.includes(tab) ? tab : "overview";
  if (slug !== `${t.tmdb_id}-${tx.slug}`) permanentRedirect(cur === "overview" ? base : `${base}?tab=${cur}`);

  const region = await userRegion(lang);
  const ctx = { lang, region };
  const dev = await deviceId();
  // Seriál bez všetkých epizód: stiahneme ich na pozadí (raz), aby sa dali otvárať a odškrtávať.
  // Roboty vyhľadávačov sťahovanie nespúšťajú (inak by prehľadávanie webu zaťažilo TMDB).
  const bot = /bot|crawl|spider|slurp|preview/i.test((await headers()).get("user-agent") ?? "");
  if (t.kind === "tv" && !t.seasons_synced_at && !bot && tmdbConfigured()) after(() => syncAllSeasonsOnce(t.id).catch(() => {}));
  const today = todayISO();
  const [fol, genres, eps, reviews, premium, wants, hides, fav, seen, plats] = await Promise.all([
    followedIds(dev), genreNames(t.kind, t.genre_ids, lang),
    t.kind === "tv" ? episodesFor(t.id, lang, dev) : Promise.resolve([]), reviewsFor(t.id, dev), isPremium(dev),
    idSet("want", dev), idSet("hidden", dev), isFavorite(dev, t.id), watchedState(dev, t, today), selectedPlats(region),
  ]);
  const visibleReviews = reviews.filter((r) => r.status === "visible").length;
  const bg = img(t.backdrop_path, "w1280");
  const poster = img(t.poster_path, "w500");
  const userPct = t.user_count >= 5 && t.user_avg != null ? Math.round(t.user_avg * 10) : null;
  const trailer = t.trailers[lang] ?? t.trailers.en;
  const airedEps = eps.filter((e) => e.air_date && e.air_date <= today);
  const counts: Partial<Record<DetailTab, number>> = { episodes: t.kind === "tv" ? eps.length || t.episodes || 0 : 0, reviews: visibleReviews + (t.ext_reviews?.length ?? 0) };

  const jsonLd = {
    "@context": "https://schema.org", "@type": t.kind === "movie" ? "Movie" : "TVSeries", name: tx.name,
    alternateName: t.original_name !== tx.name ? t.original_name : undefined, description: tx.overview ?? undefined, image: poster ?? undefined,
    [t.kind === "movie" ? "datePublished" : "startDate"]: t.release_date ?? undefined, inLanguage: lang,
    numberOfSeasons: t.kind === "tv" ? t.seasons ?? undefined : undefined, genre: genres,
    url: `${SITE_URL}${base}`,
    actor: t.cast.slice(0, 5).map((c) => ({ "@type": "Person", name: c.name })),
    director: t.kind === "movie" ? t.creators.map((n) => ({ "@type": "Person", name: n })) : undefined,
    aggregateRating: t.imdb_rating ? { "@type": "AggregateRating", ratingValue: t.imdb_rating, bestRating: 10, ratingCount: Math.max(1, t.tmdb_votes) } : undefined,
  };

  return (
    <div className="bento detail">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="dhero2 w4">
        <Fallback id={t.id} />
        {bg && <img className="bd" src={bg} alt="" fetchPriority="high" />}
        <HeroActions titleId={t.id} kind={t.kind} name={tx.name} seen={seen.aired > 0 && seen.watched >= seen.aired} canSee={t.kind === "movie" ? !t.release_date || t.release_date <= today : airedEps.length > 0}
          hidden={hides.has(t.id)} fav={fav} following={fol.has(t.id)} hint={followHint({ kind: t.kind, next_ep: t.next_ep, next_air_date: t.next_air_date }, lang)} />
        <div className="hbody">
          {poster && <img className="dposter" src={poster} alt={fmt(d.title.poster, { name: tx.name })} />}
          <div className="htext">
            <div className="hbadges">
              <span className="kind">{t.kind === "movie" ? d.common.movie : d.common.tv}</span>
              {t.score != null && <span className="avgb"><Star />{t.score}% <small>{d.dt.avg}</small></span>}
            </div>
            <h1>{tx.name}</h1>
            <p className="meta">
              {[t.year, genres.slice(0, 2).join(", "), t.kind === "tv" && t.seasons ? plural(d.common.seasons, t.seasons, lang) : null,
                t.kind === "movie" && t.runtime ? fmt(d.common.min, { n: t.runtime }) : null].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>
      </section>

      <div className="tile w4 rline">
        <a className="rcell" href={t.imdb_id ? `https://www.imdb.com/title/${t.imdb_id}/` : undefined} target="_blank" rel="noopener"><b className="mono">{t.imdb_rating?.toFixed(1) ?? "–"}</b><small>IMDb</small></a>
        <span className="rcell"><b className="mono">{t.rt_rating != null ? `${t.rt_rating}%` : "–"}</b><small>RT</small></span>
        <span className="rcell"><b className="mono">{t.tmdb_rating != null && t.tmdb_votes >= 5 ? t.tmdb_rating.toFixed(1) : "–"}</b><small>TMDB</small></span>
        <Link className="rcell" href={`${base}?tab=reviews`} scroll={false}><b className="mono">{userPct != null ? `${userPct}%` : "–"}</b><small>{SITE}</small></Link>
      </div>

      <nav className="dtabs w4" aria-label={tx.name}>
        {tabs.map((k) => (
          <Link key={k} href={k === "overview" ? base : `${base}?tab=${k}`} scroll={false} aria-current={k === cur ? "page" : undefined} replace>
            {(d.dt.tabs as Record<string, string>)[k]}{counts[k] ? <small className="mono">{counts[k]}</small> : null}
          </Link>
        ))}
      </nav>

      {cur === "overview" && <Overview {...{ t, tx, d, lang, region, ctx, dev, eps, genres, today, base, trailer, premium, plats, want: wants.has(t.id), hidden: hides.has(t.id), seen: seen.watched > 0 && t.kind === "movie" }} />}
      {cur === "episodes" && <EpisodesTab {...{ t, d, lang, eps, today, base }} />}
      {cur === "cast" && <CastTab {...{ t, d, lang, ctx }} />}
      {cur === "reviews" && <ReviewsTab {...{ t, d, lang, reviews }} />}
      {cur === "related" && <RelatedTab {...{ t, d, lang, ctx, base, fol, trailer }} />}
    </div>
  );
}

type Ctx = { lang: Lang; region: string };
type Tx = ReturnType<typeof texts>;
type EpList = import("./Episodes").EpRow[];

/** Tmavá karta s najbližšou epizódou (len ak je ohlásená). */
function NextEpCard({ t, d, lang, eps, base }: { t: TitleFull; d: Dict; lang: Lang; eps: EpList; base: string }) {
  const nd = daysUntil(t.next_air_date);
  if (t.kind !== "tv" || !t.next_ep || nd == null || nd < 0) return null;
  const e = eps.find((x) => x.season === t.next_ep!.season && x.episode === t.next_ep!.episode);
  const name = t.next_ep.episode === 1 ? fmt(d.dt.premiere, { n: t.next_ep.season }) : e?.name ?? t.next_ep.name;
  const still = img(e?.still_path ?? t.backdrop_path, "w342");
  return (
    <Link className="tile w4 nextep" href={`${base}/season/${t.next_ep.season}/episode/${t.next_ep.episode}`}>
      <span className="nthumb">{still ? <img src={still} alt="" loading="lazy" /> : <Fallback id={t.id + 7} />}</span>
      <span>
        <small className="nlbl">{d.dt.nextEp}</small>
        <b>{epCode(t.next_ep.season, t.next_ep.episode)}{name ? ` · ${name}` : ""}</b>
        <small className="muted2">{fmtDate(t.next_air_date, lang, { day: "numeric", month: "numeric", year: "numeric" })} · {rel(nd, lang)}</small>
      </span>
    </Link>
  );
}


async function Overview({ t, tx, d, lang, region, ctx, dev, eps, genres, today, base, trailer, premium, plats, want, hidden, seen }: {
  t: TitleFull; tx: Tx; d: Dict; lang: Lang; region: string; ctx: Ctx; dev: string | null; eps: EpList; genres: string[]; today: string; base: string;
  trailer: string | undefined; premium: boolean; plats: number[]; want: boolean; hidden: boolean; seen: boolean;
}) {
  const [mine, hist, onTv] = await Promise.all([myRating(dev, t.id), ratingHistogram(t.id), tvForTitle(ctx, t.id)]);
  const st = statusOf(t, d, today);
  // Číslo a počet berieme z titulu (rovnako ako v riadku hodnotení), histogram z jednotlivých hodnotení.
  const total = Math.max(t.user_count, hist.reduce((a, b) => a + b, 0));
  const avg = total ? t.user_avg ?? hist.reduce((a, n, i) => a + n * (i + 1), 0) / total : null;
  const epCount = t.kind === "tv" ? eps.length || t.episodes || 0 : 0;
  return (
    <>
      <NextEpCard {...{ t, d, lang, eps, base }} />
      {trailer && (
        <div className="tile w2">
          <a className="trailer" href={`https://www.youtube.com/watch?v=${trailer}`} target="_blank" rel="noopener">
            <img src={`https://i.ytimg.com/vi/${trailer}/hqdefault.jpg`} alt={`${d.title.trailer}: ${tx.name}`} loading="lazy" />
            <span><i><Play /></i></span>
            <em>{d.dt.trailer}</em>
          </a>
        </div>
      )}
      <div className={`tile ${trailer ? "w2" : "w4"}`}>
        {tx.overview ? <Clamp text={tx.overview} /> : <p className="prose muted">{d.title.noOverview}</p>}
        {t.original_name !== tx.name && <small className="muted">{d.title.originalTitle}: {t.original_name}</small>}
        {(st || epCount > 0) && (
          <p className="stline">
            {st && <><i style={{ background: `var(--${st.tone})` }} /><b>{st.text}</b></>}
            {t.kind === "tv" && <span className="muted">{[t.seasons ? plural(d.common.seasons, t.seasons, lang) : null, epCount ? plural(d.dt.eps, epCount, lang) : null].filter(Boolean).join(" · ")}</span>}
          </p>
        )}
        {genres.length > 0 && (
          <div className="gchips">
            {t.genre_ids.slice(0, 5).map((g, i) => genres[i] && <Link key={g} className="chip" href={href(lang, `/catalog?kind=${t.kind}&genre=${g}`)}>{genres[i]}</Link>)}
          </div>
        )}
      </div>

      <WhereTile {...{ t, d, lang, region, plats, onTv }}>
        <TitleActions titleId={t.id} kind={t.kind} want={want} hidden={hidden} seen={seen} only="want" />
      </WhereTile>
      <AdSlot variant="rect" lang={lang} hidden={premium} />

      <RatingBox {...{ d, lang, hist, total, avg }}>
        <span className="lbl"><span><Star /> {d.dt.yourRating}</span></span>
        <Rate titleId={t.id} initial={mine.value} auto={mine.auto} />
      </RatingBox>

      {t.crew?.length > 0 && (
        <div className="tile w2">
          <span className="lbl">{d.dt.creators}</span>
          <div className="crew">
            {t.crew.slice(0, 4).map((c) => (
              <Link key={c.id} href={personHref(lang, { id: c.id })}><b>{c.name}</b><span className="muted"> · {jobsText(c.jobs, d)}</span></Link>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function EpisodesTab({ t, d, lang, eps, today, base }: { t: TitleFull; d: Dict; lang: Lang; eps: EpList; today: string; base: string }) {
  const startSeason = eps.find((e) => !e.watched && e.air_date && e.air_date <= today)?.season ?? t.next_ep?.season ?? t.last_ep?.season ?? eps.at(-1)?.season ?? 1;
  const dateFmt = Object.fromEntries(eps.filter((e) => e.air_date).map((e) => [e.air_date!, fmtDate(e.air_date, lang)]));
  const aired = eps.filter((e) => e.air_date && e.air_date <= today);
  return (
    <>
      <NextEpCard {...{ t, d, lang, eps, base }} />
      <div className="tile w4">
        {aired.length > 0 && <WatchProgress key={`p${aired.filter((e) => e.watched).length}`} titleId={t.id} watched={aired.filter((e) => e.watched).length} aired={aired.length} />}
        {eps.length
          ? <Episodes key={`e${aired.filter((e) => e.watched).length}`} titleId={t.id} base={base} eps={eps} startSeason={startSeason} today={today} dateFmt={dateFmt} />
          : <p className="muted">{t.seasons && !t.seasons_synced_at ? d.watched.loading : t.status === "Ended" || t.status === "Canceled" ? d.title.ended : d.title.noNewSeason}</p>}
      </div>
    </>
  );
}

const initials = (n: string) => n.split(" ").map((w) => w[0]).slice(0, 2).join("");

async function CastTab({ t, d, lang, ctx }: { t: TitleFull; d: Dict; lang: Lang; ctx: Ctx }) {
  const known = await castElsewhere(t, ctx);
  return (
    <>
      <div className="tile w4">
        <span className="lbl"><span>{d.dt.cast}</span><span>{t.cast.length}</span></span>
        {t.cast.length ? (
          <div className="castg">
            {t.cast.map((c) => (
              <Link key={`${c.id}-${c.name}`} href={personHref(lang, { id: c.id })} className="cperson">
                {c.profile_path ? <img src={img(c.profile_path, "w185")!} alt="" loading="lazy" /> : <span className="avx">{initials(c.name)}</span>}
                <b>{c.name}</b>{c.character && <small>{c.character}</small>}
              </Link>
            ))}
          </div>
        ) : <p className="muted">{d.dt.noCast}</p>}
      </div>
      {known.length > 0 && (
        <div className="tile w2">
          <span className="lbl">{d.dt.elsewhere}</span>
          {known.map(({ person, titles }) => (
            <div key={person.id} className="kwrow">
              <Link href={personHref(lang, { id: person.id })} className="kwp">
                {person.profile_path ? <img src={img(person.profile_path, "w185")!} alt="" loading="lazy" /> : <span className="avx">{initials(person.name)}</span>}
                <span><b>{person.name}</b>{person.character && <small className="muted">{person.character}</small>}</span>
              </Link>
              <div className="kwt">
                {titles.map((x) => <Link key={x.id} prefetch={false} href={titleHref(lang, x)} title={x.name}><Thumb s={x} cls="kwimg" /></Link>)}
              </div>
            </div>
          ))}
        </div>
      )}
      {t.crew?.length > 0 && (
        <div className={`tile ${known.length ? "w2" : "w4"}`}>
          <span className="lbl">{d.dt.crew}</span>
          <div className="crew">
            {t.crew.map((c) => <Link key={c.id} href={personHref(lang, { id: c.id })}><b>{c.name}</b><span className="muted"> · {jobsText(c.jobs, d)}</span></Link>)}
          </div>
        </div>
      )}
    </>
  );
}

function ReviewsTab({ t, d, lang, reviews }: { t: TitleFull; d: Dict; lang: Lang; reviews: Awaited<ReturnType<typeof reviewsFor>> }) {
  const mineReview = reviews.find((r) => r.mine) ?? null;
  const toRow = (r: (typeof reviews)[number]) => ({ id: r.id, nickname: r.nickname, body: r.body, rating: r.rating, mine: r.mine, status: r.status,
    date: r.created_at.toLocaleDateString(ALL_LOCALES[lang].intl, { day: "numeric", month: "long", year: "numeric" }) });
  const visible = reviews.filter((r) => r.status === "visible").length;
  const ext = t.ext_reviews ?? [];
  return (
    <>
      <div className="tile w4">
        <span className="lbl"><span>{fmt(d.dt.onSite, { site: SITE })}</span><span>{visible}</span></span>
        {!visible && !mineReview && <div className="first"><b>{fmt(d.dt.beFirst, { site: SITE })}</b><p className="muted">{ext.length ? d.dt.beFirstText : d.reviews.none}</p></div>}
        <Reviews titleId={t.id} reviews={reviews.filter((r) => !r.mine).map(toRow)} mine={mineReview ? toRow(mineReview) : null} quietEmpty />
      </div>
      {ext.length > 0 && (
        <div className="tile w4">
          <span className="lbl"><span>{d.dt.otherSources}</span><span>{ext.length}</span></span>
          {ext.map((r, i) => (
            <article key={i} className="xrev">
              <header>
                <span className="src">TMDB</span><b>{r.author}</b>
                {r.rating != null && <span className="mono xr">{r.rating}/10</span>}
                {r.date && <small className="muted">{fmtDate(r.date, lang, { day: "numeric", month: "numeric", year: "numeric" })}</small>}
              </header>
              <Clamp text={r.body} lines={5} className="prose small" />
              <small className="muted">{d.dt.inEnglish}{r.url && <> · <a href={r.url} target="_blank" rel="noopener nofollow">{d.dt.readOn}</a></>}</small>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

async function RelatedTab({ t, d, lang, ctx, base, fol, trailer }: { t: TitleFull; d: Dict; lang: Lang; ctx: Ctx; base: string; fol: Set<number>; trailer?: string }) {
  const [col, sim, same] = await Promise.all([collectionParts(t, ctx), similarTo(t, ctx, { limit: 6 }), sameCreators(t, ctx)]);
  const today = todayISO();
  const vids = (t.videos?.length ? t.videos : trailer ? [{ key: trailer, name: d.dt.trailer, type: "Trailer", lang: null }] : []).slice(0, 6);
  const simIds = new Set(sim.map((s) => s.id));
  const sameShown = same.filter((s) => !simIds.has(s.id));
  return (
    <>
      {vids.length > 0 && (
        <div className="tile w4">
          <span className="lbl"><span>{d.dt.videos}</span><span>{vids.length}</span></span>
          <div className="vids">
            {vids.map((v) => (
              <a key={v.key} className="vid" href={`https://www.youtube.com/watch?v=${v.key}`} target="_blank" rel="noopener">
                <span className="vimg"><img src={`https://i.ytimg.com/vi/${v.key}/mqdefault.jpg`} alt="" loading="lazy" /><i><Play /></i></span>
                <b>{v.name}</b><small className="muted">{(d.dt.videoTypes as Record<string, string>)[v.type] ?? v.type}</small>
              </a>
            ))}
          </div>
        </div>
      )}
      {col && (
        <div className="tile w4">
          <span className="lbl"><span>{fmt(d.dt.world, { name: col.name.replace(/\s*(Collection|kolekcia|Kolekce)$/i, "") })}</span><span>{col.parts.length}</span></span>
          <div className="parts">
            {col.parts.map((p) => {
              const future = p.release_date && p.release_date > today;
              const inner = (
                <>
                  {p.card ? <Thumb s={p.card} cls="ptimg" /> : p.poster_path ? <img className="ptimg" src={img(p.poster_path, "w185")!} alt="" loading="lazy" /> : <span className="ptimg"><Fallback id={p.tmdb_id} /></span>}
                  <span>
                    <b>{p.card?.name ?? p.name}</b>
                    <small className="muted">
                      {p.release_date ? p.release_date.slice(0, 4) : d.dt.announced}
                      {p.current ? ` · ${d.dt.thisOne}` : future ? ` · ${fmt(d.dt.inCinemas, { date: fmtDate(p.release_date, lang, { day: "numeric", month: "numeric", year: "numeric" }) })}` : !p.card ? ` · ${d.dt.notInCatalog}` : ""}
                    </small>
                  </span>
                  {p.card?.providers[0] && <span className="pl" style={{ background: platformStyle(p.card.providers[0].name).color }}>{platformStyle(p.card.providers[0].name).short}</span>}
                  {future && !p.current && <span className="chipday hot"><Clock /></span>}
                </>
              );
              return p.card && !p.current
                ? <Link key={p.tmdb_id} prefetch={false} href={titleHref(lang, p.card)} className="part">{inner}</Link>
                : <div key={p.tmdb_id} className={`part${p.current ? " cur" : ""}`}>{inner}</div>;
            })}
          </div>
        </div>
      )}
      {sim.length > 0 && (
        <div className="tile w4">
          <div className="cathead"><h2>{d.dt.similar}</h2><Link className="btn soft" href={`${base}/similar`}>{d.similar.more}</Link></div>
          <div className="posters">{sim.map((x) => <Poster key={x.id} s={x} lang={lang} followed={fol.has(x.id)} />)}</div>
        </div>
      )}
      {sameShown.length > 0 && (
        <div className="tile w4">
          <div className="cathead"><h2>{d.dt.sameCreators}</h2></div>
          <div className="posters">{sameShown.map((x) => <Poster key={x.id} s={x as Card} lang={lang} followed={fol.has(x.id)} note={<span className="nx">{fmt(d.dt.by, { name: x.by })}</span>} />)}</div>
        </div>
      )}
      {!vids.length && !col && !sim.length && !sameShown.length && <div className="tile w4"><p className="muted">{d.catalog.empty}</p></div>}
    </>
  );
}
