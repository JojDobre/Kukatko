import type { Metadata } from "next";
import Link from "next/link";
import { deviceId } from "@/lib/device";
import { selectedPlats } from "@/lib/prefs";
import { anticipated, calendar, myReleases, type CalItem } from "@/lib/features";
import { genreList, providerList } from "@/lib/queries";
import { addDaysISO, daysUntil, epCode, fmtDate, hue, img, rel, todayISO } from "@/lib/format";
import { fmt, plural } from "@/lib/i18n";
import { platformStyle } from "@/lib/platforms";
import { ALL_LOCALES } from "@/lib/locales";
import { page, titleHref, type LangParams } from "@/lib/page";
import { alternates } from "@/lib/seo";
import { Thumb } from "@/components/Poster";
import CalBar from "@/components/CalBar";
import { calQuery, type CalState } from "@/lib/calendarUrl";

export const dynamic = "force-dynamic";
type SP = Promise<{ month?: string; mine?: string; k?: string; p?: string; g?: string; pr?: string }>;
const ids = (p?: string) => (p ?? "").split(".").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 20);

function monthRange(m: string | undefined) {
  const today = todayISO();
  const cur = today.slice(0, 7);
  const ok = /^\d{4}-(0[1-9]|1[0-2])$/.test(m ?? "") ? m! : cur;
  const [y, mo] = ok.split("-").map(Number);
  const last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const shift = (n: number) => { const d = new Date(Date.UTC(y, mo - 1 + n, 1)); return d.toISOString().slice(0, 7); };
  // V aktuálnom mesiaci začíname dneškom (minulé dni nikoho nezaujímajú).
  return { month: ok, cur, from: ok === cur ? today : `${ok}-01`, to: `${ok}-${String(last).padStart(2, "0")}`, prev: shift(-1), next: shift(1), today };
}

export async function generateMetadata({ params, searchParams }: { params: LangParams; searchParams: SP }): Promise<Metadata> {
  const { lang, d } = await page(params);
  return {
    title: d.calendar.title, description: d.calendar.metaDesc, alternates: alternates(lang, () => "/calendar"),
    robots: Object.keys(await searchParams).length ? { index: false, follow: true } : undefined,
  };
}

export default async function CalendarPage({ params, searchParams }: { params: LangParams; searchParams: SP }) {
  const { lang, d, ctx, h } = await page(params);
  const c = d.calendar;
  const sp = await searchParams;
  const r = monthRange(sp.month);
  const dev = await deviceId();
  const state: CalState = {
    month: r.month, mine: sp.mine === "1", kind: sp.k === "tv" || sp.k === "movie" ? sp.k : null,
    providers: ids(sp.p), genre: /^[\d.]+$/.test(sp.g ?? "") ? sp.g! : null, prem: sp.pr === "1",
  };
  const plats = await selectedPlats(ctx.region);
  const [items, mine, ant, provs, genres] = await Promise.all([
    calendar(ctx, r.from, r.to, dev, { providers: state.providers, onlyMine: state.mine, kind: state.kind, genre: state.genre ? ids(state.genre) : [], premieres: state.prem }),
    dev ? myReleases(ctx, dev, r.today, addDaysISO(r.today, 60), 12) : Promise.resolve([] as CalItem[]),
    anticipated(ctx, r.today, addDaysISO(r.today, 60), plats, 10),
    providerList(ctx.region, 3),
    genreList(ctx, state.kind ?? "all"),
  ]);
  const days = new Map<string, CalItem[]>();
  for (const it of items) days.set(it.date, [...(days.get(it.date) ?? []), it]);
  const intl = ALL_LOCALES[lang].intl;
  const monthName = new Date(r.from.slice(0, 7) + "-01T12:00:00Z").toLocaleDateString(intl, { month: "long", timeZone: "UTC", ...(r.month.slice(0, 4) !== r.today.slice(0, 4) ? { year: "numeric" } : {}) });
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const base = h("/calendar");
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

  const next = mine[0];
  const nd = next ? daysUntil(next.date) ?? 0 : 0;
  const week = mine.filter((m) => (daysUntil(m.date) ?? 99) <= 6);
  const bg = next ? img(next.backdrop_path, "w1280") ?? img(next.poster_path, "w780") : null;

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
                    <small><span className="mono fg">{epCode(m.season, m.episode)}</span>{m.ep_name && <span className="calep">{m.ep_name}</span>}{badge(m)}</small>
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
                    <small>{it.kind === "movie" ? `${d.common.movie} · ${c.movieRelease}` : `${epCode(it.season, it.episode)}${it.ep_name ? ` · ${it.ep_name}` : ""}`}</small>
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
