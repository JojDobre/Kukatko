import type { Metadata } from "next";
import Link from "next/link";
import { deviceId } from "@/lib/device";
import { stats } from "@/lib/features";
import { fmt } from "@/lib/i18n";
import { ALL_LOCALES } from "@/lib/locales";
import { img } from "@/lib/format";
import { platformStyle } from "@/lib/platforms";
import { page, titleHref, type LangParams } from "@/lib/page";
import { Fallback } from "@/components/Poster";
import { Back } from "@/components/icons";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { d } = await page(params);
  return { title: d.stats.detail, robots: { index: false } };
}

const num = (n: number, lang: string) => n.toLocaleString(lang, { maximumFractionDigits: 1 });

/** Podrobné štatistiky: čísla, mesiace, dni v týždni, platformy, žánre a najlepšie hodnotené. */
export default async function StatsDetail({ params, searchParams }: { params: LangParams; searchParams: Promise<{ year?: string }> }) {
  const { lang, d, ctx, h } = await page(params);
  const st = d.stats;
  const now = new Date().getFullYear();
  const year = Number((await searchParams).year) || now;
  const dev = await deviceId();
  const [s, prev] = dev ? await Promise.all([stats(dev, lang, year, ctx.region), stats(dev, lang, year - 1, ctx.region)]) : [null, null];
  const empty = !s || (s.episodes + s.movies + s.rated === 0);
  const intl = ALL_LOCALES[lang].intl;
  const monthLabel = (m: number) => new Date(Date.UTC(2020, m - 1, 1)).toLocaleDateString(intl, { month: "narrow", timeZone: "UTC" });
  const dayLabel = (i: number) => new Date(Date.UTC(2024, 0, i)).toLocaleDateString(intl, { weekday: "short", timeZone: "UTC" }); // 1. 1. 2024 = pondelok
  const diff = s && prev ? Math.round((s.hours - prev.hours) * 10) / 10 : 0;

  return (
    <div className="bento">
      <div className="w4 st-head">
        <Link className="round sm" href={h(`/stats?year=${year}`)} aria-label={st.back}><Back /></Link>
        <h1>{st.title}</h1>
        <nav className="seg">{[now - 1, now].map((y) => <Link key={y} href={h(`/stats/detail?year=${y}`)} aria-pressed={y === year}>{y}</Link>)}</nav>
      </div>
      {empty || !s ? <div className="tile w4"><p className="muted">{st.empty}</p></div> : (
        <>
          <div className="tile stat"><span className="rv big2 accent">{num(s.hours, lang)}</span><span className="rs">{st.hours}</span>
            {prev && prev.hours > 0 && diff !== 0 && <small className={diff > 0 ? "up" : "down"}>{fmt(diff > 0 ? st.more : st.less, { h: num(Math.abs(diff), lang), year: year - 1 })}</small>}</div>
          {[[s.episodes, st.episodes], [s.movies, st.movies], [s.rated, st.rated]].map(([v, l]) => (
            <div key={String(l)} className="tile stat"><span className="rv big2">{v}</span><span className="rs">{l}</span></div>
          ))}
          <div className="tile w2">
            <div className="lbl"><span>{st.byMonth}</span></div>
            <Bars items={Array.from({ length: 12 }, (_, i) => ({ k: monthLabel(i + 1), n: s.months.find((x) => x.month === i + 1)?.n ?? 0 }))} hi={-2} label={st.byMonth} />
          </div>
          <div className="tile w2">
            <div className="lbl"><span>{st.weekdays}</span></div>
            <Bars items={Array.from({ length: 7 }, (_, i) => ({ k: dayLabel(i + 1), n: s.weekdays.find((x) => x.dow === i + 1)?.n ?? 0 }))} hi={-2} label={st.weekdays} />
          </div>
          {s.platforms.length > 0 && (
            <div className="tile w2">
              <div className="lbl"><span>{st.platforms}</span></div>
              <PlatSplit items={s.platforms} />
            </div>
          )}
          {s.genres.length > 0 && (
            <div className="tile w2">
              <div className="lbl"><span>{st.topGenres}</span></div>
              {s.genres.map(([g, n]) => (
                <div key={g} className="gbar"><span>{g}</span><span className="bar"><i style={{ width: `${(n / s.genres[0][1]) * 100}%` }} /></span><span className="mono muted">{n}</span></div>
              ))}
            </div>
          )}
          {s.top.length > 0 && (
            <div className="tile w4 t10">
              <div className="lbl"><span>{st.topRated}</span></div>
              <ol className="t10-row st-top">
                {s.top.map((t, i) => (
                  <li key={t.id}>
                    <Link prefetch={false} href={titleHref(lang, t)} aria-label={`${i + 1}. ${t.name}, ${t.value}/10`}>
                      <span className="t10-n" aria-hidden="true">{i + 1}</span>
                      <span className="t10-img"><Fallback id={t.id} />{t.poster_path && <img src={img(t.poster_path, "w342")!} alt="" loading="lazy" />}
                        <span className="sc">{t.value}/10</span></span>
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Bars({ items, hi: hi0, label }: { items: { k: string; n: number }[]; hi: number; label: string }) {
  const max = Math.max(1, ...items.map((x) => x.n));
  const hi = hi0 === -2 ? items.findIndex((x) => x.n === max) : hi0;
  return (
    <div className="months" style={{ gridTemplateColumns: `repeat(${items.length},1fr)` }} role="img" aria-label={`${label}: ${items.map((x) => `${x.k} ${x.n}`).join(", ")}`}>
      {items.map((x, i) => (
        <div key={i} className={`mcol${i === hi ? " hi" : ""}`}><span className="mono">{x.n || ""}</span><i style={{ height: `${(x.n / max) * 100}%` }} /><small>{x.k}</small></div>
      ))}
    </div>
  );
}

function PlatSplit({ items }: { items: { name: string; n: number }[] }) {
  const total = items.reduce((a, x) => a + x.n, 0) || 1;
  return (
    <>
      <span className="psplit">{items.map((x) => <i key={x.name} style={{ width: `${(x.n / total) * 100}%`, background: platformStyle(x.name).color }} title={x.name} />)}</span>
      <span className="plegend">{items.map((x) => (
        <small key={x.name}><i style={{ background: platformStyle(x.name).color }} />{x.name} {Math.round((x.n / total) * 100)} %</small>
      ))}</span>
    </>
  );
}
