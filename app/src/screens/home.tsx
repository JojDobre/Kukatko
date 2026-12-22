import Link from "next/link";
import PromoTile from "@/components/PromoTile";
import { daysUntil, epCode, fmtDate, img, rel, tone, tvTime, epName } from "@/lib/format";
import { fmt, plural } from "@/lib/i18n";
import { titleHref } from "@/lib/links";
import { Fallback, Thumb, followHint } from "@/components/Poster";
import FollowButton from "@/components/FollowButton";
import AdSlot from "@/components/AdSlot";
import { Arrow } from "@/components/icons";
import MarkWatched from "@/components/home/MarkWatched";
import HomePlatforms from "@/components/home/HomePlatforms";
import HomeTop10 from "@/components/home/HomeTop10";
import { ALL_LOCALES } from "@/lib/locales";
import type { HomeData } from "./home.load";
import type { ScreenProps } from "./types";

/** Domov: najbližšia premiéra, pokračovať v pozeraní, tento týždeň, platformy, TV tip, top 10. */
export default function HomeView({ data, lang, d, ctx, h }: ScreenProps<HomeData>) {
  if (data.empty) {
    return (
      <section className="tile">
        <h1 style={{ fontSize: 26 }}>{d.home.preparingTitle}</h1>
        <p className="muted">{d.home.preparingText}</p>
      </section>
    );
  }
  const { f, fFollowed, week, fan, cont, hpProvs, hpItems, tv, promo, premium, topTv, topMovies } = data;
  const intl = ALL_LOCALES[lang].intl;
  const fd = daysUntil(f.next_air_date);
  const bg = img(f.backdrop_path, "w1280") ?? img(f.poster_path, "w780");
  const [c0, ...cRest] = cont;

  return (
    <div className="bento home2">
      <div className="tile feature w2 h2">
        <Link prefetch={false} href={titleHref(lang, f)} className="stretch" aria-label={f.name} />
        <Fallback id={f.id} />
        {bg && <img className="bgp" src={bg} alt="" fetchPriority="high" />}
        <span className="shade" />
        <span className="lbl"><span>{f.next_ep ? d.home.nextPremiere : d.home.topRated}</span><span>{f.providers[0]?.name ?? ""}</span></span>
        <h1 className="fh">{f.name}</h1>
        {f.next_ep && <p>{epCode(f.next_ep.season, f.next_ep.episode)}{epName(f.next_ep_name) ? ` · ${epName(f.next_ep_name)}` : ""}</p>}
        {f.next_ep && fd != null && (
          <div className="when">
            <div><b>{fd === 0 ? d.home.todayBig : fd}</b><small>{fd === 0 ? d.home.releasesToday : plural(d.common.days, fd, lang)}</small></div>
            <div><b>{fmtDate(f.next_air_date, lang)}</b><small>{d.home.releaseDate}</small></div>
          </div>
        )}
        <div className="frow"><FollowButton titleId={f.id} name={f.name} initial={fFollowed} variant="ghost" hint={followHint(f, lang)} /></div>
      </div>

      {c0 && (
        <section className="tile w2 cw">
          <div className="sh"><h2>{d.home.cont}</h2><Link className="slink" href={h("/watchlist")}>{d.home.all} <Arrow /></Link></div>
          <div className="cw-main">
            <Link prefetch={false} href={titleHref(lang, c0)} className="cw-poster" aria-label={c0.name}><Thumb s={c0} cls="" /></Link>
            <div className="cw-info">
              <Link prefetch={false} href={titleHref(lang, c0)} className="cw-t">{c0.name}</Link>
              <span className="muted">{d.home.next} <b className="fg">{epCode(c0.next_season, c0.next_episode)}</b>{epName(c0.next_name) ? ` · ${epName(c0.next_name)}` : ""}</span>
              {c0.season_total > 0 && c0.season_total <= 24 ? (
                <div className="cw-dots" aria-hidden="true">
                  {Array.from({ length: c0.season_total }, (_, i) => <i key={i} className={i < c0.season_watched ? "on" : i === c0.season_watched ? "nx" : ""} />)}
                </div>
              ) : (
                <span className="cw-bar" aria-hidden="true"><i style={{ width: `${Math.round((c0.season_watched / Math.max(1, c0.season_total)) * 100)}%` }} /></span>
              )}
              <small className="muted mono">{fmt(d.home.seasonProg, { n: c0.next_season, d: c0.season_watched, t: c0.season_total })}</small>
              <MarkWatched titleId={c0.id} season={c0.next_season} episode={c0.next_episode} />
            </div>
          </div>
          {cRest.length > 0 && (
            <div className="cw-more">
              {cRest.map((s) => (
                <Link key={s.id} prefetch={false} href={titleHref(lang, s)} className="cw-mini">
                  <Thumb s={s} cls="" />
                  <span><b>{s.name}</b><small className="mono muted">{epCode(s.next_season, s.next_episode)}</small></span>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      <section className={`tile ${c0 ? "w2" : "w2"} wk`}>
        <div className="sh"><h2>{d.home.thisWeek}</h2><Link className="slink" href={h("/calendar")}>{d.home.calendar} <Arrow /></Link></div>
        {week.length ? (
          <div className="wk-list">
            {week.map((s) => {
              const n = daysUntil(s.next_air_date)!;
              return (
                <Link key={s.id} prefetch={false} href={titleHref(lang, s)} className="wk-row">
                  <Thumb s={s} cls="" />
                  <span><b>{s.name}</b><small>{epCode(s.next_ep!.season, s.next_ep!.episode)} · {s.providers[0]?.name ?? ""}</small></span>
                  <span className={`chipday${n <= 1 ? " hot" : ""}`}>{rel(n, lang)}</span>
                </Link>
              );
            })}
          </div>
        ) : <p className="muted">{d.home.nothingThisWeek}</p>}
      </section>

      {hpProvs.length > 0 && <HomePlatforms provs={hpProvs} items={hpItems} />}

      {tv.length > 0 && (
        <section className="tile w4 tvt">
          <Link prefetch={false} href={titleHref(lang, tv[0])} className="tvt-hero">
            {img(tv[0].backdrop_path, "w780") ? <img src={img(tv[0].backdrop_path, "w780")!} alt="" loading="lazy" /> : <Fallback id={tv[0].id} />}
            <span className="tvt-shade" />
            <span className="lbl">{d.home.tvTip}</span>
            <span className="tvt-foot">
              <span><b>{tv[0].name}</b><small>{[tv[0].channel, tv[0].kind === "movie" ? d.common.movie : d.common.tv, tv[0].year].filter(Boolean).join(" · ")}</small></span>
              <span className="tvt-time"><b className="mono">{tvTime(tv[0].starts_at, ctx.region, intl)}</b>{tv[0].score != null && <small>{tv[0].score}%</small>}</span>
            </span>
          </Link>
          <div className="tvt-list">
            {tv.slice(1).sort((a, b) => +a.starts_at - +b.starts_at).map((r) => (
              <Link key={r.airing_id} prefetch={false} href={titleHref(lang, r)} className="tvt-row">
                <b className="mono">{tvTime(r.starts_at, ctx.region, intl)}</b>
                <span><b>{r.name}</b><small>{r.channel}{r.season && r.episode ? ` · ${epCode(r.season, r.episode)}` : ""}</small></span>
                <span className="mono" style={{ color: tone(r.score) }}>{r.score != null ? `${r.score}%` : ""}</span>
              </Link>
            ))}
            <Link href={h("/tv-program")} className="tvt-all">{d.tvguide.full} <Arrow /></Link>
          </div>
        </section>
      )}

      {(topTv.length > 0 || topMovies.length > 0) && <HomeTop10 tv={topTv} movie={topMovies} />}

      {promo && <PromoTile p={promo} label={d.promo.label} />}
      <AdSlot variant="feed" lang={lang} hidden={premium} />

      <Link href={h("/pick")} className="tile w4 click pfan">
        <span className="pfan-img" aria-hidden="true">
          {fan.map((s, i) => <img key={s.id} src={img(s.poster_path, "w185")!} alt="" loading="lazy" style={{ left: i * 30, top: i === 1 ? 0 : 10, transform: `rotate(${[-8, 0, 8][i]}deg)` }} />)}
        </span>
        <span className="pfan-text">
          <b>{d.home.pickTitle}</b>
          <small>{d.home.pickSub}</small>
          <span className="pfan-btn">{d.home.pickCta}</span>
        </span>
      </Link>
    </div>
  );
}
