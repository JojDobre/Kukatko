import type { Metadata } from "next";
import Link from "next/link";
import { epCode, hue, img, tone } from "@/lib/format";
import { fmt } from "@/lib/i18n";
import { ALL_LOCALES, regionName, regionTz } from "@/lib/locales";
import { page, titleHref, type LangParams } from "@/lib/page";
import { alternates } from "@/lib/seo";
import { channelBadge, tvBestToday, tvDay, tvNow, tvTime, type TvRow } from "@/lib/tvguide";
import { Thumb } from "@/components/Poster";
import TvBar, { type TvState } from "@/components/TvBar";

export const dynamic = "force-dynamic";
type SP = Promise<{ day?: string; kind?: string; sort?: string; ch?: string }>;

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { lang, d, ctx } = await page(params);
  return { title: d.tvguide.metaTitle, description: fmt(d.tvguide.intro, { region: regionName(ctx.region, lang) }), alternates: alternates(lang, () => "/tv-program") };
}

const end = (r: TvRow) => (r.ends_at ? +r.ends_at : +r.starts_at + 90 * 60000);

/** TV program: tip na večer, čo práve beží a celý deň po blokoch s filtrami ako v katalógu. */
export default async function TvProgram({ params, searchParams }: { params: LangParams; searchParams: SP }) {
  const { lang, d, ctx } = await page(params);
  const t = d.tvguide;
  const sp = await searchParams;
  const state: TvState = {
    day: Math.min(6, Math.max(0, Number(sp.day) || 0)),
    kind: sp.kind === "tv" || sp.kind === "movie" ? sp.kind : "all",
    sort: sp.sort === "score" ? "score" : "time",
    ch: (sp.ch ?? "").split(".").filter(Boolean).slice(0, 20),
  };
  const intl = ALL_LOCALES[lang].intl;
  const tz = regionTz(ctx.region);
  const now = Date.now();
  const [all, nowOn, best] = await Promise.all([
    tvDay(ctx, state.day, state.kind, state.sort),
    state.day === 0 ? tvNow(ctx, 10) : Promise.resolve([] as TvRow[]),
    state.day === 0 ? tvBestToday(ctx, "movie", 1) : Promise.resolve([] as TvRow[]),
  ]);
  // Tip: dnes najlepší film, ktorý ešte pôjde; iné dni najlepší večerný titul.
  const evening = (r: TvRow) => { const h = Number(r.starts_at.toLocaleString("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: tz })); return h >= 19 && h <= 23; };
  const tip = best[0] ?? [...all].filter(evening).sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0];
  const channels = [...new Map(all.map((r) => [r.channel_id, r.channel])).entries()].map(([id, name]) => ({ id, name, ...channelBadge(name) }));
  const rows = all.filter((r) => (!state.ch.length || state.ch.includes(r.channel_id)) && (state.day > 0 || end(r) > now));
  const days = Array.from({ length: 7 }, (_, i) => i === 0 ? d.time.today.replace(/^./, (c) => c.toUpperCase()) : i === 1 ? d.time.tomorrow.replace(/^./, (c) => c.toUpperCase())
    : new Date(now - 5 * 3600_000 + i * 86400_000).toLocaleDateString(intl, { weekday: "short", day: "numeric", timeZone: tz }));
  const hour = (r: TvRow) => Number(r.starts_at.toLocaleString("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: tz }));
  const block = (r: TvRow) => { const h = hour(r); return h >= 5 && h < 12 ? t.morning : h >= 12 && h < 18 ? t.afternoon : h >= 18 && h < 23 ? t.evening : t.night; };

  const row = (r: TvRow) => {
    const live = +r.starts_at <= now && now < end(r);
    const pct = live ? Math.round(((now - +r.starts_at) / (end(r) - +r.starts_at)) * 100) : 0;
    const cb = channelBadge(r.channel);
    return (
      <Link key={r.airing_id} prefetch={false} href={titleHref(lang, r)} className="tvr">
        <span className="tvr-t"><b className={`mono${live ? " live" : ""}`}>{tvTime(r.starts_at, ctx.region, intl)}</b><span className="tvbadge" style={{ background: cb.color }}>{cb.short}</span></span>
        <Thumb s={r} cls="rk-img" />
        <span className="rk-t"><b>{r.name}</b>
          <small>{live && <b className="tvlive2">{t.now} · </b>}{r.channel}{r.season && r.episode ? ` · ${epCode(r.season, r.episode)}` : ""} · {r.kind === "tv" ? d.common.tv : d.common.movie}</small>
          {live && <span className="tvprog"><i style={{ width: `${pct}%` }} /></span>}
        </span>
        <b className="mono" style={{ color: tone(r.score) }}>{r.score != null ? `${r.score}%` : "–"}</b>
      </Link>
    );
  };
  const groups: [string, TvRow[]][] = [];
  if (state.sort === "time") for (const r of rows) { const b = block(r); const g = groups.find((x) => x[0] === b); if (g) g[1].push(r); else groups.push([b, [r]]); }

  return (
    <div className="bento">
      <h1 className="sr">{t.title}</h1>
      {tip && (
        <Link prefetch={false} href={titleHref(lang, tip)} className="tile w4 chhero tvtip">
          {img(tip.backdrop_path, "w1280") ? <img src={img(tip.backdrop_path, "w1280")!} alt="" /> : <span className="fb" style={{ background: `linear-gradient(150deg,hsl(${hue(tip.id)} 70% 45%),hsl(${(hue(tip.id) + 35) % 360} 65% 20%))` }} />}
          <span className="tvt-shade" />
          <span className="lbl">{state.day === 0 ? t.tipTonight : t.tipDay}</span>
          <span className="tvt-foot">
            <span><b>{tip.name}</b><small>{[tip.channel, tip.kind === "tv" ? d.common.tv : d.common.movie, tip.year].filter(Boolean).join(" · ")}</small></span>
            <span className="tvt-time"><b className="mono">{tvTime(tip.starts_at, ctx.region, intl)}</b>{tip.score != null && <small>{tip.score}%</small>}</span>
          </span>
        </Link>
      )}
      {nowOn.length > 0 && (
        <section className="tile w4 tvnow">
          <div className="sh"><h2>{t.nowOn}</h2></div>
          <div className="tvnow-row">
            {nowOn.map((r) => {
              const pct = Math.round(((now - +r.starts_at) / (end(r) - +r.starts_at)) * 100);
              const cb = channelBadge(r.channel);
              const bg = img(r.backdrop_path, "w780") ?? img(r.poster_path, "w342");
              return (
                <Link key={r.airing_id} prefetch={false} href={titleHref(lang, r)} className="tvnow-card">
                  <span className="tvnow-img">
                    {bg ? <img src={bg} alt="" loading="lazy" /> : <span className="fb" style={{ background: `hsl(${hue(r.id)} 50% 35%)` }} />}
                    <span className="tvt-shade" />
                    <span className="tvbadge big" style={{ background: cb.color }}>{cb.short}</span>
                    <span className="tvnow-bar"><i style={{ width: `${pct}%` }} /></span>
                  </span>
                  <b>{r.name}</b>
                  <small className="muted">{tvTime(r.starts_at, ctx.region, intl)}{r.ends_at ? ` – ${tvTime(r.ends_at, ctx.region, intl)}` : ""} · {r.channel}</small>
                </Link>
              );
            })}
          </div>
        </section>
      )}
      <section className="tile w4 tvlist2">
        <TvBar state={state} days={days} channels={channels} />
        {rows.length === 0 && <p className="empty">{fmt(t.empty, { region: regionName(ctx.region, lang) })}</p>}
        {state.sort === "time"
          ? groups.map(([b, list]) => <div key={b} className="rk-group"><h3>{b}</h3>{list.map(row)}</div>)
          : <div className="rk-list">{rows.map(row)}</div>}
      </section>
    </div>
  );
}
