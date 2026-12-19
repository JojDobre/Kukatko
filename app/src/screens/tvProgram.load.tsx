import { ALL_LOCALES, regionTz } from "@/lib/locales";
import { channelBadge, tvBestToday, tvDay, tvNow, type TvRow } from "@/lib/tvguide";
import { type TvState } from "@/components/TvBar";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

type SP = Promise<{ day?: string; kind?: string; sort?: string; ch?: string }>;



const end = (r: TvRow) => (r.ends_at ? +r.ends_at : +r.starts_at + 90 * 60000);

/** TV program: tip na večer, čo práve beží a celý deň po blokoch s filtrami ako v katalógu. */

export async function loadTvProgram({ lang, d, ctx, h }: ScreenBase, params: RouteParams, sp: SearchParams) {
  
  const t = d.tvguide;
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
  const groups: [string, TvRow[]][] = [];
  if (state.sort === "time") for (const r of rows) { const b = block(r); const g = groups.find((x) => x[0] === b); if (g) g[1].push(r); else groups.push([b, [r]]); }
  return { t, state, intl, now, nowOn, tip, channels, rows, days, groups };
}
export type TvProgramData = Awaited<ReturnType<typeof loadTvProgram>>;
