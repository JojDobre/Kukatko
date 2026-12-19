import Link from "next/link";
import { fmt } from "@/lib/i18n";
import { img, tone } from "@/lib/format";
import { titleHref } from "@/lib/links";
import PickWizard from "@/components/PickWizard";
import TitleRows from "@/components/TitleRows";
import { Fallback } from "@/components/Poster";
import { Check, Info, Play, Refresh } from "@/components/icons";
import type { PickData } from "./pick.load";
import type { ScreenProps } from "./types";


export default function PickView({ data, lang, d, ctx, h }: ScreenProps<PickData>) {
  if (data.early) {
    const { p, mood, kind, time, anyPlats } = data;
    return (
      <div className="bento">
        <div className="tile w4 pk-tile">
          <h1 className="pk-h1">{p.title}</h1>
          <PickWizard initial={{ mood, kind, time }} />
          <small className="muted">{anyPlats ? p.onPlatforms : p.anyPlatform}</small>
        </div>
      </div>
    );
  }
  const { p, mood, kind, time, rows, q, again, top, more, prov, why, len } = data;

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
