import type { Metadata } from "next";
import Link from "next/link";
import { deviceId } from "@/lib/device";
import { selectedPlats } from "@/lib/prefs";
import { MOODS, TIMES, pick } from "@/lib/features";
import { fmt } from "@/lib/i18n";
import { img, tone } from "@/lib/format";
import { page, titleHref, type LangParams } from "@/lib/page";
import { alternates } from "@/lib/seo";
import PickWizard from "@/components/PickWizard";
import TitleRows from "@/components/TitleRows";
import { Fallback } from "@/components/Poster";
import { Check, Info, Play, Refresh } from "@/components/icons";

export const dynamic = "force-dynamic";
type SP = Promise<{ mood?: string; kind?: string; time?: string; seed?: string; edit?: string }>;

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { lang, d } = await page(params);
  return { title: d.pick.title, description: d.pick.metaDesc, alternates: alternates(lang, () => "/pick") };
}

export default async function Pick({ params, searchParams }: { params: LangParams; searchParams: SP }) {
  const { lang, d, ctx, h } = await page(params);
  const p = d.pick;
  const sp = await searchParams;
  const mood = sp.mood && sp.mood in MOODS ? sp.mood : undefined;
  const kind = sp.kind === "tv" || sp.kind === "movie" || sp.kind === "any" ? sp.kind : undefined;
  const time = sp.time && sp.time in TIMES ? (sp.time as keyof typeof TIMES) : undefined;
  const seed = Number(sp.seed) || 1;
  const ready = mood && kind && time && !sp.edit;

  if (!ready) {
    return (
      <div className="bento">
        <div className="tile w4 pk-tile">
          <h1 className="pk-h1">{p.title}</h1>
          <PickWizard initial={{ mood, kind, time }} />
          <small className="muted">{(await selectedPlats(ctx.region)).length ? p.onPlatforms : p.anyPlatform}</small>
        </div>
      </div>
    );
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

  return (
    <div className="bento">
      <nav className="w4 pk-sum" aria-label={p.title}>
        <span className="chip on">{p.moods[mood as keyof typeof p.moods]}</span>
        <span className="chip on">{kind === "any" ? p.either : kind === "tv" ? d.common.tv : d.common.movie}</span>
        <span className="chip on">{p.times[time]}</span>
        <Link className="pk-edit" href={h(`/pick?${q}&edit=1`)}>{p.edit}</Link>
      </nav>
      {!top ? <div className="tile w4"><p className="empty">{p.none}</p><Link className="btn soft" href={h("/pick")}>{p.restart}</Link></div> : (
        <>
          <section className="tile w4 pk-hero">
            <Link prefetch={false} href={titleHref(lang, top)} className="pk-img">
              <Fallback id={top.id} />
              {(top.backdrop_path || top.poster_path) && <img src={img(top.backdrop_path ?? top.poster_path, "w780")!} alt="" />}
              <span className="pk-badge">{p.tipToday}</span>
              <span className="pk-cap"><b>{top.name}</b>
                <small>{[top.kind === "movie" ? d.common.movie : d.common.tv, top.year, len].filter(Boolean).join(" · ")}
                  {top.score != null && <> · <b style={{ color: tone(top.score) === "var(--good)" ? "#5BE39A" : undefined }}>{top.score} %</b></>}</small></span>
            </Link>
            <div className="pk-body">
              <ul className="pk-why">{why.map((w) => <li key={w}><Check />{w}</li>)}</ul>
              <div className="pk-acts">
                {prov ? <a className="btn" href={`/out/${top.id}/${prov.id}?r=${ctx.region}`} target="_blank" rel="noopener sponsored nofollow"><Play />{fmt(p.watchOn, { p: prov.name })}</a>
                  : <Link className="btn" prefetch={false} href={titleHref(lang, top)}><Info />{p.detail}</Link>}
                <Link className="round" href={again} scroll={false} aria-label={p.another} title={p.another}><Refresh /></Link>
                {prov && <Link className="round" prefetch={false} href={titleHref(lang, top)} aria-label={p.detail} title={p.detail}><Info /></Link>}
              </div>
            </div>
          </section>
          {more.length > 0 && (
            <div className="tile w4"><div className="lbl"><span>{p.orTry}</span></div><TitleRows rows={more} lang={lang} /></div>
          )}
        </>
      )}
    </div>
  );
}
