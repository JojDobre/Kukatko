import type { Metadata } from "next";
import Link from "next/link";
import { deviceId } from "@/lib/device";
import { followed, recommended, type Card } from "@/lib/queries";
import { continueWatching } from "@/lib/extra";
import { followedWithUpcoming, hiddenList, myReleases, stats, wantList } from "@/lib/features";
import { addDaysISO, daysUntil, epCode, fmtDate, hue, img, rel, todayISO } from "@/lib/format";
import { fmt, plural } from "@/lib/i18n";
import { platformStyle } from "@/lib/platforms";
import { page, titleHref, type LangParams } from "@/lib/page";
import Poster, { Fallback, Thumb } from "@/components/Poster";
import MarkWatched from "@/components/home/MarkWatched";
import WatchManage, { type ManageItem, type ManageTab } from "@/components/watch/WatchManage";
import IcalRow from "@/components/watch/IcalRow";
import { Arrow, Chart, Dice, EyeOff, Pencil, Play, Users } from "@/components/icons";

export const dynamic = "force-dynamic";
type SP = Promise<{ edit?: string }>;
const TABS: ManageTab[] = ["tv", "movie", "want", "hidden"];

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { d } = await page(params);
  return { title: d.watchlist.metaTitle, robots: { index: false } };
}

export default async function Watchlist({ params, searchParams }: { params: LangParams; searchParams: SP }) {
  const { lang, d, ctx, h } = await page(params);
  const w = d.watchlist;
  const sp = await searchParams;
  const dev = await deviceId();
  const today = todayISO();
  const [mine, cont, week, want, hid, rec, st, upIds] = await Promise.all([
    dev ? followed(ctx, dev) : Promise.resolve([] as Card[]),
    dev ? continueWatching(ctx, dev, today, 8) : Promise.resolve([]),
    dev ? myReleases(ctx, dev, today, addDaysISO(today, 6), 8) : Promise.resolve([]),
    dev ? wantList(ctx, dev) : Promise.resolve([] as Card[]),
    dev ? hiddenList(ctx, dev) : Promise.resolve([] as Card[]),
    recommended(ctx, dev, 12),
    dev ? stats(dev, lang, new Date().getFullYear()) : Promise.resolve(null),
    dev ? followedWithUpcoming(dev, today) : Promise.resolve(new Set<number>()),
  ]);
  const base = h("/watchlist");
  const tab = TABS.includes(sp.edit as ManageTab) ? (sp.edit as ManageTab) : null;

  const badge = (p?: { name: string }) => {
    if (!p) return null;
    const s = platformStyle(p.name);
    return <span className="pl" style={{ background: s.color }}>{s.short}</span>;
  };
  const statusLabel = (s: Card) => {
    const x = (s.status ?? "").toLowerCase();
    if (x.includes("ended") || x.includes("cancel")) return w.stEnded;
    if (x.includes("production")) return w.stProd;
    if (x.includes("planned")) return w.stPlanned;
    return w.stReturning;
  };
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const day = (iso: string) => {
    const n = daysUntil(iso);
    if (n === 0) return d.home.todayBig;
    if (n === 1) return cap(d.time.tomorrow);
    return cap(fmtDate(iso, lang));
  };

  // Panel „Čo sledujem“ (otvára ho ceruzka, „Všetko“ pri Chcem vidieť a Skryté tituly).
  const mItem = (s: Card, sub: string): ManageItem => ({ id: s.id, name: s.name, href: titleHref(lang, s), poster: img(s.poster_path, "w185"), sub });
  const typeSub = (s: Card) => [s.kind === "tv" ? d.common.tv : d.common.movie, s.providers[0]?.name ?? (s.kind === "tv" ? statusLabel(s) : s.year)].filter(Boolean).join(" · ");
  const lists: Record<ManageTab, ManageItem[]> = {
    tv: mine.filter((s) => s.kind === "tv").map((s) => mItem(s, typeSub(s))),
    movie: mine.filter((s) => s.kind === "movie").map((s) => mItem(s, typeSub(s))),
    want: want.map((s) => mItem(s, typeSub(s))),
    hidden: hid.map((s) => mItem(s, [s.kind === "tv" ? d.common.tv : d.common.movie, s.year].filter(Boolean).join(" · "))),
  };
  const sheet = tab && <WatchManage tab={tab} lists={lists} close={base} />;

  // Nič nesledujem: krátke vysvetlenie a tipy na začiatok.
  if (!mine.length && !want.length && !cont.length) {
    return (
      <div className="bento">
        <h1 className="wl-h1 w4">{w.metaTitle}</h1>
        <section className="tile w4">
          <h2 style={{ fontSize: 22 }}>{w.startTitle}</h2>
          <p className="muted">{w.startText}</p>
        </section>
        <section className="tile w4">
          <div className="sh"><h2>{w.startWith}</h2></div>
          <div className="posters">{rec.map((s) => <Poster key={s.id} s={s} lang={lang} followed={false} />)}</div>
        </section>
        {sheet}
      </div>
    );
  }

  const [c0, ...queue] = cont;
  const hero = c0 ? img(c0.backdrop_path, "w1280") ?? img(c0.poster_path, "w780") : null;
  // Čaká na novú sériu: najprv aktívne seriály; ukončené len vtedy, keď aktívnych je málo (v zozname zostávajú).
  const isEnded = (s: Card) => /ended|cancel/i.test(s.status ?? "");
  const waitAll = mine.filter((s) => s.kind === "tv" && (daysUntil(s.next_air_date) ?? -1) < 0 && !upIds.has(s.id));
  const active = waitAll.filter((s) => !isEnded(s));
  const waiting = active.length >= 6 ? active : [...active, ...waitAll.filter(isEnded)];
  const fan = [...want, ...rec].filter((s) => s.poster_path).slice(0, 3);
  const nowM = new Date().getMonth() + 1;
  const spark = Array.from({ length: 6 }, (_, i) => nowM - 5 + i).map((m) => (m > 0 ? st?.months.find((x) => x.month === m)?.n ?? 0 : 0));
  const sMax = Math.max(1, ...spark);
  const dotsOf = (done: number, total: number) => total > 0 && total <= 24 ? (
    <span className="wl-dots" aria-hidden="true">{Array.from({ length: total }, (_, i) => <i key={i} className={i < done ? "on" : i === done ? "nx" : ""} />)}</span>
  ) : <span className="wl-bar" aria-hidden="true"><i style={{ width: `${Math.round((done / Math.max(1, total)) * 100)}%` }} /></span>;

  return (
    <div className="bento">
      <h1 className="wl-h1 w4">{w.metaTitle}</h1>

      {c0 && (
        <div className="tile w4 wl-hero">
          <Link prefetch={false} href={titleHref(lang, c0)} className="stretch" aria-label={c0.name} />
          {hero ? <img className="bgp" src={hero} alt="" fetchPriority="high" /> : <Fallback id={c0.id} />}
          <span className="shade" />
          <span className="lbl">{d.home.cont}</span>
          {c0.unwatched > 1 && <span className="wl-new">{plural(w.toWatch, c0.unwatched, lang)}</span>}
          <div className="wl-hfoot">
            <b className="wl-ht">{c0.name}</b>
            <span className="wl-hs"><b className="mono">{epCode(c0.next_season, c0.next_episode)}</b>{c0.next_name ? ` · ${c0.next_name}` : ""}{c0.providers[0] ? ` · ${c0.providers[0].name}` : ""}</span>
            <span className="wl-hbar"><i style={{ width: `${Math.round((c0.season_watched / Math.max(1, c0.season_total)) * 100)}%` }} /></span>
            <span className="wl-hact">
              <MarkWatched titleId={c0.id} season={c0.next_season} episode={c0.next_episode} variant="hero" label={w.markWatched} />
              <Link href={`${titleHref(lang, c0)}/season/${c0.next_season}/episode/${c0.next_episode}`} className="wl-hplay" aria-label={epCode(c0.next_season, c0.next_episode)}><Play /></Link>
            </span>
          </div>
        </div>
      )}

      {queue.length > 0 && (
        <section className="tile w4 wl-queue">
          {queue.map((s) => (
            <div key={s.id} className="wl-q">
              <Link prefetch={false} href={titleHref(lang, s)} className="wl-qp"><Thumb s={s} cls="" /></Link>
              <Link href={`${titleHref(lang, s)}/season/${s.next_season}/episode/${s.next_episode}`} className="wl-qt">
                <span className="wl-qn"><b>{s.name}</b>{s.unwatched > 1 && <em>{plural(w.toWatch, s.unwatched, lang)}</em>}</span>
                <small><b className="mono">{epCode(s.next_season, s.next_episode)}</b>{s.next_name ? ` · ${s.next_name}` : ""}</small>
                {dotsOf(s.season_watched, s.season_total)}
              </Link>
              <MarkWatched titleId={s.id} season={s.next_season} episode={s.next_episode} variant="round" label={`${w.markWatched}: ${s.name} ${epCode(s.next_season, s.next_episode)}`} />
            </div>
          ))}
        </section>
      )}

      {week.length > 0 && (
        <section className="tile w4 wl-sec">
          <div className="sh"><h2>{d.home.thisWeek}</h2><Link className="slink" href={h("/calendar?mine=1")}>{d.home.calendar} <Arrow /></Link></div>
          <div className="rk-list">
            {week.map((e) => {
              const n = daysUntil(e.date);
              return (
                <Link key={`${e.title_id}-${e.season}-${e.episode}`} prefetch={false} href={titleHref(lang, e)} className="rk">
                  <Thumb s={{ id: e.title_id, poster_path: e.poster_path }} cls="rk-img" />
                  <span className="rk-t"><b>{e.name}</b><small><span className="mono">{epCode(e.season, e.episode)}</span> · {day(e.date)}{badge(e.providers[0])}</small></span>
                  <span className={`chipday${n != null && n <= 2 ? " hot" : ""}`}>{rel(n, lang)}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="tile w4 wl-sec">
        <div className="sh">
          <h2>{w.waitNew}{waiting.length > 0 && <span className="wl-n mono">{waiting.length}</span>}</h2>
          <Link href={`${base}?edit=tv`} scroll={false} className="wl-edit" aria-label={w.edit} title={w.edit}><Pencil /></Link>
        </div>
        {waiting.length ? (
          <div className="wl-row">
            {waiting.map((s) => {
              const ended = isEnded(s);
              return (
                <Link key={s.id} prefetch={false} href={titleHref(lang, s)} className="wl-pc">
                  <span className="wl-pimg"><Thumb s={s} cls="" />{!ended && s.seasons ? <span className="wl-tag">S{String(s.seasons + 1).padStart(2, "0")}</span> : null}</span>
                  <b>{s.name}</b><small className="muted">{statusLabel(s)}</small>
                </Link>
              );
            })}
          </div>
        ) : <p className="muted">{w.allHaveNext}</p>}
      </section>

      <section className="tile w4 wl-sec">
        <div className="sh">
          <h2>{d.want.list}{want.length > 0 && <span className="wl-n mono">{want.length}</span>}</h2>
          {want.length > 0 && <Link className="slink" href={`${base}?edit=want`} scroll={false}>{d.home.all} <Arrow /></Link>}
        </div>
        {want.length ? (
          <div className="wl-want">
            {want.slice(0, 8).map((s) => (
              <Link key={s.id} prefetch={false} href={titleHref(lang, s)} className="wl-wp" aria-label={s.name}>
                <Thumb s={s} cls="" />
                <span className="wl-wb">{s.providers[0] ? badge(s.providers[0]) : <span className="wl-nowhere">{w.nowhere}</span>}</span>
              </Link>
            ))}
          </div>
        ) : <p className="muted">{d.want.empty}</p>}
      </section>

      <Link href={h("/pick")} className="tile w4 wl-pick">
        <span className="wl-pic"><Dice /></span>
        <span className="wl-ptx"><b>{w.pickTitle}</b><small>{w.pickSub}</small></span>
        <span className="wl-fan" aria-hidden="true">
          {fan.map((s, i) => <img key={s.id} src={img(s.poster_path, "w185")!} alt="" loading="lazy" style={{ right: 14 + (fan.length - 1 - i) * 22, transform: `translateY(-50%) rotate(${[-8, 0, 8][i]}deg)` }} />)}
        </span>
      </Link>

      <section className="tile w4 wl-acts">
        <Link href={h("/together")} className="wl-act">
          <span className="wl-aic" style={{ ["--c" as string]: "#5B2BE0" }}><Users /></span>
          <span className="wl-tt"><b>{w.togetherTitle}</b><small>{w.togetherSub}</small></span>
          <span className="wl-avs" aria-hidden="true"><i style={{ background: `hsl(${hue(1)} 60% 50%)` }} /><i style={{ background: `hsl(${hue(7)} 60% 50%)` }} /></span>
          <span className="wl-chev" aria-hidden="true">›</span>
        </Link>
        <Link href={h("/stats")} className="wl-act">
          <span className="wl-aic" style={{ ["--c" as string]: "#16A361" }}><Chart /></span>
          <span className="wl-tt"><b>{w.statsTitle}</b><small>{st && st.episodes > 0 ? fmt(w.statsLine, { e: st.episodes, h: Math.round(st.hours) }) : w.statsEmpty}</small></span>
          <span className="wl-spark" aria-hidden="true">{spark.map((n, i) => <i key={i} className={i === 5 ? "on" : ""} style={{ height: 6 + Math.round((n / sMax) * 22) }} />)}</span>
          <span className="wl-chev" aria-hidden="true">›</span>
        </Link>
      </section>

      <section className="tile w4 wl-acts wl-tools">
        <IcalRow />
        <Link href={`${base}?edit=hidden`} scroll={false} className="wl-trow">
          <span className="wl-tic"><EyeOff /></span>
          <span className="wl-tt"><b>{w.hiddenTitle}{hid.length > 0 ? ` · ${hid.length}` : ""}</b><small>{w.hiddenSub}</small></span>
          <span className="wl-chev" aria-hidden="true">›</span>
        </Link>
      </section>

      {sheet}
    </div>
  );
}
