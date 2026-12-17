import Link from "next/link";
import { type Card } from "@/lib/queries";
import { fmt } from "@/lib/i18n";
import { platformStyle } from "@/lib/platforms";
import Poster from "@/components/Poster";
import TitleRows from "@/components/TitleRows";
import TogetherInvite from "@/components/TogetherInvite";
import type { TogetherData } from "./together.load";
import type { ScreenProps } from "./types";

type P = { name: string | null; picture: string | null } | null;
function Avatar({ p, label, cls }: { p: P; label: string; cls: string }) {
  return p?.picture
    ? <span className={`tg-av ${cls}`}><img src={p.picture} alt="" referrerPolicy="no-referrer" /></span>
    : <span className={`tg-av ${cls}`}>{label}</span>;
}

export default function TogetherView({ data, lang, d, ctx, h }: ScreenProps<TogetherData>) {
  if (data.early) {
    const { t, code, invalid } = data;
    return (
      <div className="bento">
        {invalid && <div className="tile w4 errbox">{t.invalid}</div>}
        <TogetherInvite waiting={!!code && !invalid} />
      </div>
    );
  }
  const { t, code, kind, pair, matches, fol, me, friend, plats, meA, both, one, rest, forYou, fname, byId, shared } = data;

  const wMe = (m: { wa: boolean; wb: boolean }) => (meA ? m.wa : m.wb);
  const wFr = (m: { wa: boolean; wb: boolean }) => (meA ? m.wb : m.wa);
  const ini = (s: string) => s.slice(0, 1).toUpperCase();
  const mine = <Avatar p={me} label={t.you} cls="me sm" />;
  const theirs = <Avatar p={friend} label={ini(fname)} cls="fr sm" />;
  const who = (s: Card) => {
    const m = byId.get(s.id)!;
    return <span className="tg-who" title={wMe(m) && wFr(m) ? t.bothWant : wMe(m) ? t.wantsMe : fmt(t.wantsFriend, { name: fname })}>{wMe(m) && mine}{wFr(m) && theirs}</span>;
  };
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
        <div className="tile w4"><div className="lbl"><span>{t.neither}</span></div>
          <div className="posters tg-three">{rest.slice(0, 3).map((s) => <Poster key={s.id} s={s} lang={lang} followed={fol.has(s.id)} />)}</div></div>
      )}
    </div>
  );

}
