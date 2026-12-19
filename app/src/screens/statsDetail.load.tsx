import { deviceId } from "@/lib/device";
import { stats } from "@/lib/features";
import { ALL_LOCALES } from "@/lib/locales";
import { img } from "@/lib/format";
import { platformStyle } from "@/lib/platforms";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

const num = (n: number, lang: string) => n.toLocaleString(lang, { maximumFractionDigits: 1 });

/** Podrobné štatistiky: čísla, mesiace, dni v týždni, platformy, žánre a najlepšie hodnotené. */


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

export async function loadStatsDetail({ lang, d, ctx, h }: ScreenBase, params: RouteParams, sp: SearchParams) {
  
  const st = d.stats;
  const now = new Date().getFullYear();
  const year = Number(sp.year) || now;
  const dev = await deviceId();
  const [s, prev] = dev ? await Promise.all([stats(dev, lang, year, ctx.region), stats(dev, lang, year - 1, ctx.region)]) : [null, null];
  const empty = !s || (s.episodes + s.movies + s.rated === 0);
  const intl = ALL_LOCALES[lang].intl; // 1. 1. 2024 = pondelok
  const diff = s && prev ? Math.round((s.hours - prev.hours) * 10) / 10 : 0;
  return { st, now, year, s, prev, empty, intl, diff };
}
export type StatsDetailData = Awaited<ReturnType<typeof loadStatsDetail>>;
