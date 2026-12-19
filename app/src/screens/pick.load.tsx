import { deviceId } from "@/lib/device";
import { selectedPlats } from "@/lib/prefs";
import { MOODS, TIMES, pick } from "@/lib/features";
import { fmt } from "@/lib/i18n";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

type SP = Promise<{ mood?: string; kind?: string; time?: string; seed?: string; edit?: string }>;

export async function loadPick({ lang, d, ctx, h }: ScreenBase, params: RouteParams, sp: SearchParams) {
  
  const p = d.pick;
  const mood = sp.mood && sp.mood in MOODS ? sp.mood : undefined;
  const kind = sp.kind === "tv" || sp.kind === "movie" || sp.kind === "any" ? sp.kind : undefined;
  const time = sp.time && sp.time in TIMES ? (sp.time as keyof typeof TIMES) : undefined;
  const seed = Number(sp.seed) || 1;
  const ready = mood && kind && time && !sp.edit;

  if (!ready) {
    const anyPlats = (await selectedPlats(ctx.region)).length > 0;
    return { early: true as const, p, mood, kind, time, anyPlats };
  }

  const dev = await deviceId();
  const plats = await selectedPlats(ctx.region);
  const rows = await pick(ctx, { mood, kind, time, providers: plats, deviceId: dev, seed });
  const q = `mood=${mood}&kind=${kind}&time=${time}`;
  const again = h(`/pick?${q}&seed=${(seed * 7919 + 13) % 1000003}`);
  const [top, ...more] = rows;
  const stream = top?.providers.filter((x) => x.type === "flatrate" || x.type === "free" || x.type === "ads") ?? [];
  const prov = stream.find((x) => plats.includes(x.id)) ?? stream[0] ?? top?.providers[0];
  const mineProv = !!prov && plats.includes(prov.id);
  const why = top ? [
    prov ? (mineProv ? fmt(p.whyMine, { p: prov.name }) : fmt(p.whyOn, { p: prov.name })) : null,
    mood !== "surprise" ? fmt(p.whyMood, { mood: p.moods[mood as keyof typeof p.moods] }) : null,
    top.score != null ? fmt(p.whyScore, { score: top.score }) : null,
    dev ? p.whyNew : null,
  ].filter(Boolean) : [];
  const len = top?.runtime ? fmt(top.kind === "movie" ? p.min : p.epMin, { n: top.runtime }) : null;
  return { early: false as const, p, mood, kind, time, rows, q, again, top, more, prov, why, len };
}
export type PickData = Awaited<ReturnType<typeof loadPick>>;
