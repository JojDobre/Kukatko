import type { Metadata } from "next";
import Link from "next/link";
import { sql } from "@/lib/db";
import { deviceId } from "@/lib/device";
import { followedIds, type Card } from "@/lib/queries";
import { deviceProfile, pairPlatforms, togetherForYou, togetherMatches } from "@/lib/features";
import { fmt } from "@/lib/i18n";
import { platformStyle } from "@/lib/platforms";
import { page, type LangParams } from "@/lib/page";
import Poster from "@/components/Poster";
import TitleRows from "@/components/TitleRows";
import TogetherInvite from "@/components/TogetherInvite";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { d } = await page(params);
  return { title: d.together.title, robots: { index: false } };
}

type P = { name: string | null; picture: string | null } | null;
function Avatar({ p, label, cls }: { p: P; label: string; cls: string }) {
  return p?.picture
    ? <span className={`tg-av ${cls}`}><img src={p.picture} alt="" referrerPolicy="no-referrer" /></span>
    : <span className={`tg-av ${cls}`}>{label}</span>;
}

export default async function Together({ params, searchParams }: { params: LangParams; searchParams: Promise<{ code?: string; kind?: string }> }) {
  const { lang, d, ctx, h } = await page(params);
  const t = d.together;
  const sp = await searchParams;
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
    return (
      <div className="bento">
        {invalid && <div className="tile w4 errbox">{t.invalid}</div>}
        <TogetherInvite waiting={!!code && !invalid} />
      </div>
    );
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
  const ini = (s: string) => s.slice(0, 1).toUpperCase();
  const mine = <Avatar p={me} label={t.you} cls="me sm" />;
  const theirs = <Avatar p={friend} label={ini(fname)} cls="fr sm" />;
  const byId = new Map(matches.map((m) => [m.id, m]));
  const who = (s: Card) => {
    const m = byId.get(s.id)!;
    return <span className="tg-who" title={wMe(m) && wFr(m) ? t.bothWant : wMe(m) ? t.wantsMe : fmt(t.wantsFriend, { name: fname })}>{wMe(m) && mine}{wFr(m) && theirs}</span>;
  };
  const provNames = new Map<number, string>();
  for (const m of matches) for (const p of m.providers) provNames.set(p.id, p.name);
  const shared = (plats.both.length ? plats.both : plats.all).map((id) => provNames.get(id)).filter((x): x is string => !!x);
  const kq = (k: string | null) => h(`/together?code=${code}${k ? `&kind=${k}` : ""}`);

  return (
    <div className="bento">
      <div className="tile w4 tg-head">
        <div className="tg-intro">
          <span className="tg-pair"><Avatar p={me} label={t.you} cls="me" /><Avatar p={friend} label={ini(fname)} cls="fr" /></span>
          <span><h1>{fmt(t.pairTitle, { name: fname })}</h1>
            <span className="tg-plats"><small className="muted">{shared.length ? t.sharedPlatforms : t.allPlatforms}</small>
              {shared.slice(0, 5).map((n) => { const st = platformStyle(n); return <span key={n} className="pl" style={{ background: st.color }} title={n}>{st.short}</span>; })}</span></span>
        </div>
        <nav className="chips" aria-label={t.all}>
          {([[null, t.all], ["movie", d.common.movies], ["tv", d.common.tvs]] as const).map(([k, l]) => (
            <Link key={String(k)} href={kq(k)} className={`chip${kind === k ? " on" : ""}`} aria-current={kind === k ? "page" : undefined} scroll={false}>{l}</Link>
          ))}
        </nav>
      </div>
      {!matches.length && !forYou.rows.length && <div className="tile w4"><p className="empty">{t.none}</p></div>}
      {both.length > 0 && (
        <div className="tile w4"><div className="lbl"><span className="good">{t.bothWant}</span><span>{both.length}</span></div>
          <TitleRows rows={both} lang={lang} right={who} /></div>
      )}
      {one.length > 0 && (
        <div className="tile w4"><div className="lbl"><span>{t.oneWants}</span><span>{one.length}</span></div>
          <TitleRows rows={one} lang={lang} right={who} /></div>
      )}
      {forYou.rows.length > 0 && (
        <div className="tile w4 tg-foryou">
          <div className="lbl"><span>{t.forYou}</span><span>{forYou.rows.length}</span></div>
          {forYou.basis.length > 0 && <p className="muted small">{fmt(t.forYouBasis, { list: forYou.basis.join(", ") })}</p>}
          <div className="posters rowscroll">{forYou.rows.map((s) => <Poster key={s.id} s={s} lang={lang} followed={fol.has(s.id)} />)}</div>
        </div>
      )}
      {rest.length > 0 && (
        <div className="tile w4"><div className="lbl"><span>{t.neither}</span><span>{rest.length}</span></div>
          <div className="posters">{rest.map((s) => <Poster key={s.id} s={s} lang={lang} followed={fol.has(s.id)} />)}</div></div>
      )}
    </div>
  );
}
