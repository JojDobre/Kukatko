import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deviceId } from "@/lib/device";
import { followedIds, newArrivals, providerList, removedRecently, trending, type Ctx } from "@/lib/queries";
import { continueWatching } from "@/lib/extra";
import { episodesThisWeek, myTitlesOn, providerGenres, providerStats, worthVerdict } from "@/lib/platform";
import { epCode, img, fmtDate, todayISO, daysUntil, rel } from "@/lib/format";
import { fmt, plural } from "@/lib/i18n";
import { platformPrice, platformStyle } from "@/lib/platforms";
import { selectedPlats } from "@/lib/prefs";
import { page, titleHref } from "@/lib/page";
import { alternates } from "@/lib/seo";
import { loc, regionName, type Lang } from "@/lib/locales";
import Poster, { Thumb } from "@/components/Poster";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ lang: string; slug: string }> };

async function provider(ctx: Ctx, slug: string) {
  const p = (await providerList(ctx.region, 1)).find((x) => x.slug === slug);
  if (!p) notFound();
  return p;
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, d, ctx } = await page(params);
  const p = await provider(ctx, (await params).slug);
  return {
    title: fmt(d.platform.metaTitle, { p: p.name }),
    description: fmt(d.platform.metaDesc, { p: p.name }),
    alternates: alternates(lang, () => `/platform/${p.slug}`),
  };
}

const money = (n: number, cur: string, lang: Lang) =>
  new Intl.NumberFormat(loc(lang).intl, { style: "currency", currency: cur, maximumFractionDigits: n >= 100 ? 0 : 2 }).format(n);
const iso = (x: Date) => x.toISOString().slice(0, 10);
const Arrow = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>;

export default async function PlatformPage({ params }: P) {
  const { lang, d, ctx, h } = await page(params);
  const p = await provider(ctx, (await params).slug);
  const dev = await deviceId();
  const today = todayISO();
  const [stats, fresh, gone, week, popular, genres, fol, mine, cont, myPlats] = await Promise.all([
    providerStats(ctx, p.id),
    newArrivals(ctx, { limit: 18, providerId: p.id, days: 7 }),
    removedRecently(ctx, 8, 30, p.id),
    episodesThisWeek(ctx, p.id, 8),
    trending(ctx, null, 10, [p.id]),
    providerGenres(ctx, p.id, 8),
    followedIds(dev),
    dev ? myTitlesOn(ctx, dev, p.id) : Promise.resolve([]),
    dev ? continueWatching(ctx, dev, today, 30) : Promise.resolve([]),
    selectedPlats(ctx.region),
  ]);
  const t = d.dt;
  const st = platformStyle(p.name);
  const isMine = myPlats.includes(p.id);
  const price = platformPrice(ctx.region, p.name);
  const going = cont.filter((s) => s.providers.some((x) => x.id === p.id)).slice(0, 3);
  const minutes = mine.reduce((a, s) => a + s.left_min, 0);
  const verdict = price ? worthVerdict(price.price, minutes, price.cinema) : null;
  const catalogHref = (q = "") => h(`/catalog?p=${p.id}${q}`);

  return (
    <div className="bento platpg">
      <section className="tile w4 plhero" style={{ "--pc": st.color } as React.CSSProperties}>
        <div className="plhero-top">
          {p.logo_path ? <img src={img(p.logo_path, "w92")!} alt="" className="phlogo" /> : <span className="phlogo phlogo-f">{st.short}</span>}
          <Link href={h("/notifications")} className="gbtn" aria-label={d.nav.notifications}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
          </Link>
        </div>
        {isMine && <span className="phbadge">✓ {t.myPlatform}</span>}
        <h1>{p.name}</h1>
        <p className="phsub">
          {regionName(ctx.region, lang)}
          {price && <> · {fmt(t.priceFrom, { p: money(price.price, price.currency, lang) })}</>}
        </p>
      </section>

      <section className="tile w4 pstats">
        <div><b>{stats.total}</b><small>{t.sTitles}</small></div>
        <div><b className="up">+{stats.added}</b><small>{t.sNew}</small></div>
        <div><b className={stats.removed ? "down" : ""}>{stats.removed ? `−${stats.removed}` : "0"}</b><small>{t.sGone}</small></div>
        <div><b>{stats.avg != null ? `${stats.avg}%` : "–"}</b><small>{t.sAvg}</small></div>
      </section>

      {mine.length > 0 && (
        <section className="tile w4">
          <div className="sh"><h2>{t.fromList}</h2><Link className="slink" href={h("/watchlist")}>{t.all} <Arrow /></Link></div>
          <p className="muted psubline">{plural(t.fromListText, mine.length, lang, { p: p.name })}</p>
          <div className="posters row">{mine.slice(0, 12).map((s) => <Poster key={s.id} s={s} lang={lang} followed={fol.has(s.id)} />)}</div>
        </section>
      )}

      {going.length > 0 && (
        <section className="tile w2">
          <div className="sh"><h2>{fmt(t.continueOn, { p: p.name })}</h2></div>
          <div className="wk-list">
            {going.map((s) => (
              <Link key={s.id} href={h(`/tv/${s.tmdb_id}-${s.slug}/season/${s.next_season}/episode/${s.next_episode}`)} className="wk-row">
                <Thumb s={s} cls="" />
                <span><b>{s.name}</b><small>{fmt(t.nextUp, { ep: epCode(s.next_season, s.next_episode) })}{s.next_name ? ` · ${s.next_name}` : ""}</small></span>
                <span className="pbar" aria-hidden="true"><i style={{ width: `${Math.round((s.season_watched / Math.max(1, s.season_total)) * 100)}%` }} /></span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {price && dev && mine.length > 0 && verdict && (
        <section className={`tile ${going.length ? "w2" : "w4"} worth`}>
          <div className="sh"><h2>{t.worth}</h2></div>
          {verdict.level === "none" ? <p className="muted">{fmt(t.worthNone, { p: p.name })}</p> : (
            <>
              <div className={`wverdict ${verdict.level}`}>
                <span className="wico" aria-hidden="true">{verdict.level === "bad" ? "✕" : "✓"}</span>
                <div>
                  <b>{verdict.level === "good" ? t.worthGood : verdict.level === "ok" ? t.worthOk : t.worthBad}</b>
                  <small>{fmt(t.worthHour, { p: money(verdict.perHour!, price.currency, lang) })}</small>
                </div>
              </div>
              <div className="wmeter" aria-hidden="true"><i style={{ left: `${verdict.pos}%` }} /></div>
              <div className="wscale" aria-hidden="true"><span>{t.scaleBad}</span><span>{t.scaleGood}</span></div>
              <div className="wchips">
                <span>{fmt(t.perMonth, { p: money(price.price, price.currency, lang) })}</span>
                <span>{fmt(t.hoursLeft, { n: Math.round(minutes / 60) })}</span>
                <span>{verdict.perHour! < price.cinema ? t.cheaper : t.pricier}</span>
              </div>
              <p className="muted wnote">{t.worthNote}</p>
            </>
          )}
        </section>
      )}

      {fresh.length > 0 && (
        <section className="tile w4">
          <div className="sh"><h2>{t.newWeek}</h2><Link className="slink" href={h(`/charts/new-${p.slug}`)}>{t.charts} <Arrow /></Link></div>
          <div className="posters row">{fresh.map((s) => <Poster key={s.id} s={s} lang={lang} followed={fol.has(s.id)}
            note={<span className="nx">{rel(daysUntil(iso(s.added)), lang)}</span>} />)}</div>
        </section>
      )}

      {week.length > 0 && (
        <section className="tile w2 wk">
          <div className="sh"><h2>{t.newEpisodes}</h2><Link className="slink" href={h("/calendar")}>{t.calendar} <Arrow /></Link></div>
          <div className="wk-list">
            {week.map((s) => {
              const n = daysUntil(s.air_date)!;
              return (
                <Link key={s.id} href={h(`/tv/${s.tmdb_id}-${s.slug}/season/${s.season}/episode/${s.episode}`)} className="wk-row">
                  <Thumb s={s} cls="" />
                  <span><b>{s.name}</b><small>{epCode(s.season, s.episode)}{s.ep_name ? ` · ${s.ep_name}` : ""}</small></span>
                  <span className={`chipday${n === 0 ? " hot" : ""}`}>{n < 0 ? fmtDate(s.air_date, lang) : rel(n, lang)}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {gone.length > 0 && (
        <section className="tile w2">
          <div className="sh"><h2>{t.gone}</h2></div>
          <div className="wk-list">
            {gone.map((s) => (
              <Link key={s.id} prefetch={false} href={titleHref(lang, s)} className="wk-row">
                <Thumb s={s} cls="" />
                <span><b>{s.name}</b><small>{s.kind === "movie" ? d.common.movie : d.common.tv}</small></span>
                <span className="chipday">{fmt(t.goneOn, { date: fmtDate(iso(s.removed), lang, { day: "numeric", month: "numeric" }) })}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {popular.length > 0 && (
        <section className="tile w4">
          <div className="sh"><h2>{fmt(t.popular, { p: p.name })}</h2><Link className="slink" href={h(`/charts/trending-${p.slug}`)}>{t.charts} <Arrow /></Link></div>
          <ol className="posters row ptop">{popular.map((s, i) => (
            <li key={s.id}><span className="ptnum" aria-hidden="true">{i + 1}</span><Poster s={s} lang={lang} followed={fol.has(s.id)} /></li>
          ))}</ol>
        </section>
      )}

      {genres.length > 0 && (
        <section className="tile w4">
          <div className="sh"><h2>{t.genres}</h2></div>
          <div className="pgenres">
            {genres.map((g) => (
              <Link key={g.name} href={catalogHref(`&genre=${g.ids.join(".")}`)} className="pgenre"><b>{g.name}</b><small>{g.count}</small></Link>
            ))}
          </div>
          <Link href={catalogHref()} className="btn pfull" style={{ background: st.color, color: "#fff" }}>{fmt(t.fullCatalog, { p: p.name })} <Arrow /></Link>
        </section>
      )}
    </div>
  );
}
