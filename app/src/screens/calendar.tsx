import Link from "next/link";
import { type CalItem } from "@/lib/features";
import { daysUntil, epCode, fmtDate, hue, img, rel, epName } from "@/lib/format";
import { fmt, plural } from "@/lib/i18n";
import { platformStyle } from "@/lib/platforms";
import { titleHref } from "@/lib/links";
import { Thumb } from "@/components/Poster";
import CalBar from "@/components/CalBar";
import { calQuery } from "@/lib/calendarUrl";
import type { CalendarData } from "./calendar.load";
import type { ScreenProps } from "./types";

const ids = (p?: string) => (p ?? "").split(".").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 20);

export default function CalendarView({ data, lang, d, ctx, h }: ScreenProps<CalendarData>) {
  const { c, r, state, plats, mine, ant, provs, genres, days, monthName, base, next, nd, week, bg } = data;

  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const nav = (m: string) => base + calQuery({ ...state, month: m }, r.cur);
  const dayName = (iso: string) => {
    const n = daysUntil(iso);
    if (n === 0) return d.home.todayBig;
    if (n === 1) return cap(d.time.tomorrow);
    return cap(fmtDate(iso, lang, { weekday: "long", day: "numeric", month: "numeric" }));
  };
  const badge = (it: CalItem) => {
    const p = it.providers[0];
    if (!p) return null;
    const st = platformStyle(p.name);
    return <span className="pl" style={{ background: st.color }}>{st.short}</span>;
  };
  return (
    <div className="bento">
      <h1 className="sr">{c.title}</h1>

      {next && (
        <Link prefetch={false} href={titleHref(lang, next)} className="tile w4 chhero calhero">
          {bg ? <img src={bg} alt="" /> : <span className="fb" style={{ background: `linear-gradient(150deg,hsl(${hue(next.title_id)} 70% 45%),hsl(${(hue(next.title_id) + 35) % 360} 65% 20%))` }} />}
          <span className="tvt-shade" />
          <span className="lbl">{c.nextMine}</span>
          <span className="tvt-foot">
            <span><b>{next.name}</b><small>{[dayName(next.date), epCode(next.season, next.episode), next.providers[0]?.name].filter(Boolean).join(" · ")}</small></span>
            <span className="calcd">
              {nd === 0 ? <span><b>{d.home.todayBig}</b></span> : <span><b className="mono">{nd}</b><small>{plural(d.common.days, nd, lang)}</small></span>}
            </span>
          </span>
        </Link>
      )}

      {mine.length > 0 && (
        <section className="tile w4 calmine">
          <div className="sh"><h2>{c.mySeries}</h2></div>
          {week.length ? (
            <div className="rk-list">
              {week.map((m) => (
                <Link key={`${m.title_id}-${m.season}-${m.episode}`} prefetch={false} href={titleHref(lang, m)} className="rk">
                  <Thumb s={{ id: m.title_id, poster_path: m.poster_path }} cls="rk-img" />
                  <span className="rk-t">
                    <em className={(daysUntil(m.date) ?? 9) <= 1 ? "hot" : ""}>{dayName(m.date)}</em>
                    <b>{m.name}</b>
                    <small><span className="mono fg">{epCode(m.season, m.episode)}</span>{epName(m.ep_name) && <span className="calep">{epName(m.ep_name)}</span>}{badge(m)}</small>
                  </span>
                </Link>
              ))}
            </div>
          ) : <p className="muted">{c.noMine}</p>}
        </section>
      )}

      {ant.length > 0 && (
        <section className="tile w4 calant">
          <div className="sh"><h2>{c.anticipated}</h2></div>
          <div className="calant-row">
            {ant.map((a) => {
              const n = daysUntil(a.date);
              return (
                <Link key={a.title_id} prefetch={false} href={titleHref(lang, a)} className="calant-c">
                  <span className="calant-img">
                    <Thumb s={{ id: a.title_id, poster_path: a.poster_path }} cls="" />
                    <span className="calant-d"><b className="mono">{fmtDate(a.date, lang, { day: "numeric", month: "numeric" })}</b><small>{rel(n, lang)}</small></span>
                  </span>
                  <b>{a.name}</b>
                  <small className="muted">{a.kind === "movie" ? d.common.movie : a.season > 1 ? fmt(c.season, { n: a.season }) : c.newSeries}</small>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="tile w4 calfull">
        <div className="sh">
          <h2>{c.heading}</h2>
          <span className="calnav">
            <Link className="ibtn sm" href={nav(r.prev)} aria-label={c.prev} scroll={false}>‹</Link>
            <b>{cap(monthName)}</b>
            <Link className="ibtn sm" href={nav(r.next)} aria-label={c.next} scroll={false}>›</Link>
          </span>
        </div>
        <CalBar base={base} state={state} defMonth={r.cur} myPlats={plats}
          provs={provs.slice(0, 12).map((p) => { const st = platformStyle(p.name); return { id: p.id, name: p.name, logo: img(p.logo_path, "w92"), color: st.color, short: st.short }; })}
          genres={genres.map((g) => ({ ids: g.ids, name: g.name }))} />
        {days.size === 0 && <p className="empty">{c.empty}</p>}
        <div className="calgrid">
          {[...days].map(([date, list]) => (
            <div key={date} className={`rk-group${date === r.today ? " today" : ""}`}>
              <h3>{(daysUntil(date) ?? 9) <= 1 ? `${dayName(date)} · ${fmtDate(date, lang, { weekday: "long", day: "numeric", month: "numeric" })}` : dayName(date)}</h3>
              {list.map((it) => (
                <Link key={`${it.title_id}-${it.season}-${it.episode}`} prefetch={false} href={titleHref(lang, it)} className="rk">
                  <Thumb s={{ id: it.title_id, poster_path: it.poster_path }} cls="rk-img" />
                  <span className="rk-t">
                    <b>{it.name}{it.followed && <i className="caldot" aria-label={d.home.watching} />}</b>
                    <small>{it.kind === "movie" ? `${d.common.movie} · ${c.movieRelease}` : `${epCode(it.season, it.episode)}${epName(it.ep_name) ? ` · ${epName(it.ep_name)}` : ""}`}</small>
                  </span>
                  <span className="calr">
                    {(it.episode === 1 || it.kind === "movie") && <span className="chipday hot">{c.premiere}</span>}
                    {badge(it)}
                  </span>
                </Link>
              ))}
            </div>
          ))}
        </div>
      </section>
    </div>
  );

}
