import { epCode, img } from "@/lib/format";
import { fmt, plural, type Dict } from "@/lib/i18n";
import { ALL_LOCALES, regionName, regionTz, type Lang } from "@/lib/locales";
import { platformStyle } from "@/lib/platforms";
import type { TitleFull } from "@/lib/queries";
import { SITE } from "@/lib/site";
import type { Provider } from "@/lib/tmdb";
import type { tvForTitle } from "@/lib/tvguide";
import { Chevron, Play } from "../icons";

/** Bloky zdieľané detailom titulu a epizódy. */

export const jobsText = (jobs: string[], d: Dict) =>
  [...new Set(jobs.map((j) => (d.dt.jobs as Record<string, string>)[j] ?? j.toLowerCase()))].join(", ");

function providerType(p: Provider, d: Dict) {
  return p.type === "flatrate" ? d.title.flatrate : p.type === "free" ? d.title.free : d.title.ads;
}

/** Hodnotenie komunity (číslo + histogram 1–10) a pod ním tvoje hodnotenie (children). */
export function RatingBox({ d, lang, hist, total, avg, children }: { d: Dict; lang: Lang; hist: number[]; total: number; avg: number | null; children?: React.ReactNode }) {
  const max = Math.max(1, ...hist);
  return (
    <div className="tile w2 r5">
      <div className="r5top">
        <div>
          <b className="mono r5n">{avg != null ? avg.toLocaleString(ALL_LOCALES[lang].intl, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "–"}</b>
          <small className="muted">{total ? plural(d.dt.community, total, lang, { site: SITE }) : d.dt.noRatings}</small>
        </div>
        {hist.some((n) => n > 0) && <div className="hist" aria-hidden="true">
          {hist.map((n, i) => <i key={i} style={{ height: `${8 + (n / max) * 92}%` }} data-top={n === max && n > 0} />)}
        </div>}
      </div>
      {children && <div className="r5me">{children}</div>}
    </div>
  );
}

type Airing = Awaited<ReturnType<typeof tvForTitle>>[number];

/** Kde pozerať: veľké tlačidlo hlavnej platformy (najprv tvoje platformy), ostatné v riadkoch, TV program. */
export function WhereTile({ t, d, lang, region, plats, onTv = [], children }: { t: TitleFull; d: Dict; lang: Lang; region: string; plats: number[]; onTv?: Airing[]; children?: React.ReactNode }) {
  const rank = (p: Provider) => (plats.includes(p.id) ? 0 : 1) * 10 + ({ flatrate: 0, free: 1, ads: 2 } as Record<string, number>)[p.type];
  const providers = [...(t.providers[region] ?? [])].sort((a, b) => rank(a) - rank(b));
  const [main, ...rest] = providers;
  const ms = main ? platformStyle(main.name) : null;
  return (
    <div className="tile w2">
      <span className="lbl"><span>{d.title.whereToWatch}</span><span>{regionName(region, lang)}</span></span>
      {main && ms ? (
        <a className="wbig" style={{ background: ms.color }} href={`/out/${t.id}/${main.id}?r=${region}`} target="_blank" rel="noopener sponsored nofollow">
          {main.logo_path ? <img src={img(main.logo_path, "w92")!} alt="" /> : <span className="pl">{ms.short}</span>}
          <span><b>{fmt(d.dt.watchOn, { p: main.name })}</b><small>{plats.includes(main.id) ? d.dt.inYourSub : providerType(main, d)}</small></span>
          <Play />
        </a>
      ) : <p className="muted">{fmt(d.dt.notAvailable, { region: regionName(region, lang) })} {d.dt.wantHint}</p>}
      {rest.map((p) => {
        const s = platformStyle(p.name);
        return (
          <a key={p.id} className="wrow2" href={`/out/${t.id}/${p.id}?r=${region}`} target="_blank" rel="noopener sponsored nofollow">
            {p.logo_path ? <img src={img(p.logo_path, "w92")!} alt="" /> : <span className="pl" style={{ background: s.color }}>{s.short}</span>}
            <span><b>{p.name}</b><small>{providerType(p, d)}</small></span>
            <Chevron />
          </a>
        );
      })}
      {onTv.length > 0 && (
        <div className="tvon">
          <span className="lbl"><span>{d.tvguide.onTv}</span></span>
          {onTv.map((a) => (
            <div key={+a.starts_at}>
              <b>{a.channel}{a.season && a.episode ? ` · ${epCode(a.season, a.episode)}` : ""}</b>
              <span className="mono">{a.starts_at.toLocaleString(ALL_LOCALES[lang].intl, { weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", timeZone: regionTz(region) })}</span>
            </div>
          ))}
        </div>
      )}
      {children}
      <small className="muted">{d.title.availabilityNote}</small>
    </div>
  );
}

