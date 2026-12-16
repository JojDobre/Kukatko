import type { Metadata } from "next";
import Link from "next/link";
import { deviceId } from "@/lib/device";
import { stats } from "@/lib/features";
import { fmt, plural } from "@/lib/i18n";
import { img } from "@/lib/format";
import { SITE } from "@/lib/site";
import { page, titleHref, type LangParams } from "@/lib/page";
import ShareRecap from "@/components/ShareRecap";
import { Fallback } from "@/components/Poster";
import { Bolt, Chart } from "@/components/icons";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { d } = await page(params);
  return { title: d.stats.title, robots: { index: false } };
}

const num = (n: number, lang: string) => n.toLocaleString(lang, { maximumFractionDigits: 1 });

/** Ročný súhrn ako farebná karta na zdieľanie; podrobnosti sú na /stats/detail. */
export default async function Stats({ params, searchParams }: { params: LangParams; searchParams: Promise<{ year?: string }> }) {
  const { lang, d, ctx, h } = await page(params);
  const st = d.stats;
  const now = new Date().getFullYear();
  const year = Number((await searchParams).year) || now;
  const dev = await deviceId();
  const [s, prev] = dev ? await Promise.all([stats(dev, lang, year, ctx.region), stats(dev, lang, year - 1, ctx.region)]) : [null, null];
  const empty = !s || (s.episodes + s.movies + s.rated === 0);
  const diff = s && prev ? Math.round((s.hours - prev.hours) * 10) / 10 : 0;

  return (
    <div className="bento">
      <div className="w4 st-years">
        {[now - 1, now].map((y) => <Link key={y} className={`chip${y === year ? " on" : ""}`} href={h(`/stats?year=${y}`)} aria-current={y === year ? "page" : undefined}>{y}</Link>)}
      </div>
      {empty ? (
        <div className="tile w4"><h1>{fmt(st.recap, { year })}</h1><p className="muted">{st.empty}</p></div>
      ) : (
        <section className="tile w4 st-story">
          <h1 className="st-k">{fmt(st.yourYear, { year })}</h1>
          <div>
            <b className="st-big mono">{num(s.hours, lang)}</b>
            <b className="st-unit">{st.hours}</b>
            {prev && prev.hours > 0 && diff !== 0 && <small className="st-diff">{fmt(diff > 0 ? st.more : st.less, { h: num(Math.abs(diff), lang), year: year - 1 })}</small>}
          </div>
          <div className="st-mini">
            {[[s.episodes, st.episodes], [s.movies, st.movies], [s.rated, st.rated]].map(([v, l]) => (
              <span key={String(l)}><b className="mono">{v}</b><small>{l}</small></span>
            ))}
          </div>
          {s.most && (
            <Link className="st-card" prefetch={false} href={titleHref(lang, s.most)}>
              <span className="st-post"><Fallback id={s.most.id} />{s.most.poster_path && <img src={img(s.most.poster_path, "w185")!} alt="" />}</span>
              <span><small>{st.mostWatched}</small><b>{s.most.name}</b>
                <small>{[s.most.kind === "tv" ? plural(st.epCount, s.most.n, lang) : null, s.most.value ? fmt(st.yourRating, { v: s.most.value }) : null].filter(Boolean).join(" · ")}</small></span>
            </Link>
          )}
          {s.genres[0] && (
            <div className="st-card">
              <span className="st-icon"><Bolt /></span>
              <span><small>{st.yourGenre}</small><b>{s.genres[0][0]}</b><small>{fmt(st.genreLine, { n: s.genres[0][1], total: Math.max(s.titles, s.genres[0][1]) })}</small></span>
            </div>
          )}
        </section>
      )}
      {!empty && (
        <div className="w4 st-acts">
          <ShareRecap year={year} title={fmt(st.recapTitle, { year, site: SITE })} />
          <Link className="btn soft" href={h(`/stats/detail?year=${year}`)}><Chart />{st.detail}</Link>
        </div>
      )}
    </div>
  );
}
