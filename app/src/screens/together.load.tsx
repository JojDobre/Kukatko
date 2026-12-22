import { sql } from "@/lib/db";
import { deviceId } from "@/lib/device";
import { followedIds } from "@/lib/queries";
import { deviceProfile, pairPlatforms, togetherForYou, togetherMatches } from "@/lib/features";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

type P = { name: string | null; picture: string | null } | null;
function Avatar({ p, label, cls }: { p: P; label: string; cls: string }) {
  return p?.picture
    ? <span className={`tg-av ${cls}`}><img src={p.picture} alt="" referrerPolicy="no-referrer" /></span>
    : <span className={`tg-av ${cls}`}>{label}</span>;
}

export async function loadTogether({ lang, d, ctx, h }: ScreenBase, params: RouteParams, sp: SearchParams) {
  
  const t = d.together;
  const code = (sp.code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  const kind = sp.kind === "tv" || sp.kind === "movie" ? sp.kind : null;
  const dev = await deviceId();
  let pair: { a: string; b: string } | null = null;
  let invalid = false;
  if (code && dev) {
    // Kamarát otvoril odkaz (alebo zadal kód): spojíme zariadenia. Odkaz potom funguje pre oboch.
    await sql`INSERT INTO devices (id) VALUES (${dev}) ON CONFLICT DO NOTHING`;
    const [r] = await sql<{ device_a: string; device_b: string | null }[]>`
      UPDATE pair_codes SET device_b = COALESCE(device_b, CASE WHEN device_a <> ${dev} THEN ${dev}::uuid END)
      WHERE code = ${code} AND expires_at > now() RETURNING device_a, device_b`;
    if (!r) invalid = true;
    else if (r.device_b && (dev === r.device_a || dev === r.device_b)) pair = { a: r.device_a, b: r.device_b };
  }

  if (!pair) {
    return { early: true as const, t, code, invalid };
  }

  const other = dev === pair.a ? pair.b : pair.a;
  const [matches, fol, me, friend, plats] = await Promise.all([
    togetherMatches(ctx, pair.a, pair.b, kind), followedIds(dev), deviceProfile(dev!), deviceProfile(other), pairPlatforms(ctx, pair.a, pair.b),
  ]);
  const meA = dev === pair.a;
  const wMe = (m: { wa: boolean; wb: boolean }) => (meA ? m.wa : m.wb);
  const wFr = (m: { wa: boolean; wb: boolean }) => (meA ? m.wb : m.wa);
  const both = matches.filter((m) => wMe(m) && wFr(m));
  const one = matches.filter((m) => wMe(m) !== wFr(m));
  const rest = matches.filter((m) => !wMe(m) && !wFr(m));
  const forYou = await togetherForYou(ctx, pair.a, pair.b, kind, matches.map((m) => m.id));
  const fname = friend?.name?.split(" ")[0] || t.friend;
  const byId = new Map(matches.map((m) => [m.id, m]));
  const provNames = new Map<number, string>();
  for (const m of matches) for (const p of m.providers) provNames.set(p.id, p.name);
  const shared = (plats.both.length ? plats.both : plats.all).map((id) => provNames.get(id)).filter((x): x is string => !!x);
  // `pair` (id zariadení) sa von nesmie dostať: id zariadenia je zároveň prihlásenie.
  return { early: false as const, t, code, kind, matches, fol, me, friend, plats, meA, both, one, rest, forYou, fname, byId, shared };
}
export type TogetherData = Awaited<ReturnType<typeof loadTogether>>;
