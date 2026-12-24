import Link from "next/link";
import { fmtDate, img } from "@/lib/format";
import { fmt, plural } from "@/lib/i18n";
import { titleHref } from "@/lib/links";
import { platformStyle } from "@/lib/platforms";
import { Fallback } from "@/components/Poster";
import AddToPlaylist from "@/components/playlists/AddToPlaylist";
import SagaSeen from "@/components/saga/SagaSeen";
import { Play } from "@/components/icons";
import type { SagaData } from "./saga.load";
import type { ScreenProps } from "./types";

export default function SagaView({ data, lang, d, h }: ScreenProps<SagaData>) {
  const { id, world, name, path, story, parts, next, done, nick } = data;
  const t = d.saga;
  const nx = parts.find((p) => p.key === next);
  const fan = parts.map((p) => p.card?.poster_path ?? p.poster_path).filter((x): x is string => !!x).slice(0, 3);
  return (
    <div className="bento">
      <section className="tile w4 sgh">
        <span className="sgt-fan" aria-hidden="true">{fan.length ? fan.map((x, i) => <img key={x} src={img(x, "w342")!} alt="" className={`f${i}`} />)
          : parts.slice(0, 3).map((p, i) => <span key={p.key} className={`f${i}`}><Fallback id={p.card?.id ?? p.tmdb_id} /></span>)}</span>
        <div className="sgh-t">
          <h1 className="sg-h1">{name}</h1>
          <small className="muted">{done > 0 ? fmt(t.progress, { w: done, t: parts.length }) : plural(t.parts, parts.length, lang)}</small>
          <span className="bar"><i style={{ width: `${Math.round((done / Math.max(1, parts.length)) * 100)}%` }} /></span>
        </div>
        <div className="sgh-a">
          {nx?.card ? <Link className="btn" href={titleHref(lang, nx.card)}><Play /><span>{done > 0 || nx.prog ? t.next : t.start}: {nx.card.name}</span></Link>
            : done > 0 && !next && <b className="good">{t.done}</b>}
          <AddToPlaylist sagaId={id} nick={nick} label={t.addAll} />
        </div>
      </section>
      <section className="tile w4">
        <div className="cathead"><h2>{t.order}</h2>
          {world && <nav className="chips" aria-label={t.order}>
            <Link className={`chip${story ? "" : " on"}`} href={h(path)} scroll={false} replace aria-current={story ? undefined : "page"}>{t.release}</Link>
            <Link className={`chip${story ? " on" : ""}`} href={h(`${path}?order=story`)} scroll={false} replace aria-current={story ? "page" : undefined}>{t.story}</Link>
          </nav>}
        </div>
        <p className="muted small">{story ? t.storyHint : t.releaseHint}</p>
        <ol className="sgl">
          {parts.map((p, i) => {
            const c = p.card;
            const poster = c?.poster_path ?? p.poster_path;
            const pls = (c?.providers ?? []).filter((x) => x.type !== "buy" && x.type !== "rent").slice(0, 3);
            const body = (
              <>
                <span className="trow-th"><Fallback id={p.tmdb_id} />{poster && <img src={img(poster, "w185")!} alt="" loading="lazy" />}</span>
                <span className="trow-info">
                  <b className="trow-name">{c?.name ?? p.name}</b>
                  <span className="trow-meta">{[p.kind === "movie" ? d.common.movie : d.common.tv, p.future && p.date ? fmtDate(p.date, lang, { day: "numeric", month: "numeric", year: "numeric" }) : p.year, p.kind === "tv" && p.prog && !p.done ? fmt(t.progress, { w: p.prog.w, t: p.prog.a }) : null].filter(Boolean).join(" · ")}</span>
                  <span className="pm">{pls.length ? pls.map((x) => { const st = platformStyle(x.name); return <span key={x.id} className="pl" style={{ background: st.color }} title={x.name}>{st.short}</span>; })
                    : <small className="muted">{p.future ? t.soon : c ? t.nowhere : t.notIn}</small>}</span>
                </span>
              </>
            );
            return (
              <li key={p.key} className={`${p.done ? "done" : ""}${p.key === next ? " next" : ""}`}>
                <span className="sgn mono">{i + 1}</span>
                {c ? <Link prefetch={false} href={titleHref(lang, c)} className="sgl-m">{body}</Link> : <span className="sgl-m">{body}</span>}
                {c && p.kind === "movie" && !p.future ? <SagaSeen titleId={c.id} name={c.name} seen={p.done} /> : p.done && <span className="sgok">✓</span>}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
