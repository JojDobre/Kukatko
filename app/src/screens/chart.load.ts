import { notFound } from "next/navigation";
import { chartTitle, parseChartKey } from "@/lib/charts";
import { CHART_FILTERS, chartList, movement, snapshotKey, type Period } from "@/lib/chartdata";
import { genreList, providerList } from "@/lib/queries";
import { selectedPlats } from "@/lib/prefs";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

const ids = (p?: string) => (p ?? "").split(".").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 20);

export async function loadChart({ d, ctx }: ScreenBase, params: RouteParams, sp: SearchParams) {
  const keyPath = params.key;
  const sel = await parseChartKey(ctx, keyPath);
  if (!sel) notFound();
  const flags = CHART_FILTERS[sel.type];
  const kind: "tv" | "movie" | null = flags.kind && (sp.k === "tv" || sp.k === "movie") ? sp.k : null;
  const locked = sel.provider?.id ?? null;
  const providers = [...new Set([...(locked ? [locked] : []), ...ids(sp.p)])];
  const genre = /^[\d.]+$/.test(sp.g ?? "") ? sp.g! : null;
  const period: string = flags.period && (["year", "5y", "2010", "2000", "1990", "1980"].includes(sp.y ?? "")) ? sp.y! : "all";
  const size = flags.size && [10, 50].includes(Number(sp.n)) ? Number(sp.n) : 100;
  const opts = { kind, providers, genre: genre ? ids(genre) : [], period: (/^\d+$/.test(period) ? Number(period) : period) as Period, limit: size };
  const gKind = sel.type === "best-tv" ? "tv" : sel.type === "best-movies" ? "movie" : kind ?? "all";
  const [rows, provs, genres, mine] = await Promise.all([chartList(ctx, sel.type, opts), providerList(ctx.region, 3), genreList(ctx, gKind), selectedPlats(ctx.region)]);
  const moves = await movement(ctx.region, snapshotKey(sel.type, opts), rows.map((r) => r.id));
  return { sel, keyPath, flags, kind, locked, providers, genre, period, size, rows, provs, genres, mine, moves, title: chartTitle(sel, d) };
}
export type ChartData = Awaited<ReturnType<typeof loadChart>>;
