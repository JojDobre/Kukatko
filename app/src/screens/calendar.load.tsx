import { deviceId } from "@/lib/device";
import { selectedPlats } from "@/lib/prefs";
import { anticipated, calendar, myReleases, type CalItem } from "@/lib/features";
import { genreList, providerList } from "@/lib/queries";
import { addDaysISO, daysUntil, img, todayISO } from "@/lib/format";
import { ALL_LOCALES } from "@/lib/locales";
import { type CalState } from "@/lib/calendarUrl";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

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

export async function loadCalendar({ lang, d, ctx, h }: ScreenBase, params: RouteParams, sp: SearchParams) {
  
  const c = d.calendar;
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
  const base = h("/calendar");

  const next = mine[0];
  const nd = next ? daysUntil(next.date) ?? 0 : 0;
  const week = mine.filter((m) => (daysUntil(m.date) ?? 99) <= 6);
  const bg = next ? img(next.backdrop_path, "w1280") ?? img(next.poster_path, "w780") : null;
  return { c, r, state, plats, mine, ant, provs, genres, days, monthName, base, next, nd, week, bg };
}
export type CalendarData = Awaited<ReturnType<typeof loadCalendar>>;
