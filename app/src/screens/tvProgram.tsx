import Link from "next/link";
import { epCode, hue, img, tone } from "@/lib/format";
import { fmt } from "@/lib/i18n";
import { regionName } from "@/lib/locales";
import { titleHref } from "@/lib/links";
import { channelBadge, tvTime } from "@/lib/format";
import type { TvRow } from "@/lib/tvguide";
import { Thumb } from "@/components/Poster";
import TvBar from "@/components/TvBar";
import type { TvProgramData } from "./tvProgram.load";
import type { ScreenProps } from "./types";

const end = (r: TvRow) => (r.ends_at ? +r.ends_at : +r.starts_at + 90 * 60000);

export default function TvProgramView({ data, lang, d, ctx, h }: ScreenProps<TvProgramData>) {
  const { t, state, intl, now, nowOn, tip, channels, rows, days, groups } = data;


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
