import Link from "next/link";
import { type Card } from "@/lib/queries";
import { fmt } from "@/lib/i18n";
import { hue, img, tone } from "@/lib/format";
import { platformStyle } from "@/lib/platforms";
import { personHref, titleHref } from "@/lib/links";
import { catalogQuery } from "@/lib/catalogUrl";
import { followHint } from "@/components/Poster";
import FollowButton from "@/components/FollowButton";
import RankList from "@/components/RankList";
import SearchBox, { RecentSearches } from "@/components/SearchBox";
import { Arrow } from "@/components/icons";
import type { SearchData } from "./search.load";
import type { ScreenProps } from "./types";

const GCOL = ["#3A3A3C", "#E0A21F", "#1A3FA0", "#9B2C55", "#16A361", "#5B2BE0"];

export default function SearchView({ data, lang, d, ctx, h }: ScreenProps<SearchData>) {
  if (data.early) {
    const { q, trend, tiles } = data;
    return (
      <>
        <SearchBox initial={q} />
        <div className="bento">
          <RecentSearches />
          {trend.length > 0 && (
            <section className="tile w4">
              <div className="sh"><h2>{d.search.trending}</h2></div>
              <ol className="strend">
                {trend.map((t, i) => (
                  <li key={t.id}><Link prefetch={false} href={titleHref(lang, t)}><span className={`mono${i < 3 ? " hot" : ""}`}>{i + 1}</span><b>{t.name}</b><Arrow /></Link></li>
                ))}
              </ol>
            </section>
          )}
          {tiles.length > 0 && (
            <section className="tile w4">
              <div className="sh"><h2>{d.search.byGenre}</h2></div>
              <div className="sgen">
                {tiles.map((g, i) => (
                  <Link key={g.name} href={h("/catalog") + catalogQuery({ kind: "all", sort: "score", genre: g.ids.join("."), year: null, runtime: null, score: null, lang: null, all: false, view: "grid" })} style={{ background: GCOL[i % GCOL.length] }}>
                    <b>{g.name}</b>
                    {g.poster_path && <img src={img(g.poster_path, "w185")!} alt="" loading="lazy" />}
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </>
    );
  }
  const { q, rows, people, fol, gm, best, more, mineP, bp, bg } = data;

  const gn = (s: Card) => s.genre_ids.slice(0, 2).map((id) => gm[`${s.kind}:${id}`]).filter(Boolean).join(", ");
  return (
    <>
      <SearchBox initial={q} />
      <div className="bento">
        <h1 className="sr">{fmt(d.search.resultsFor, { q })}</h1>
        {!best && !people.length && <div className="tile w4"><p className="empty">{d.search.nothing}</p></div>}
        {best && (
          <section className="tile w4 sbest">
            <Link prefetch={false} href={titleHref(lang, best)} className="sbest-img">
              {bg ? <img src={bg} alt="" /> : <span className="fb" style={{ background: `linear-gradient(150deg,hsl(${hue(best.id)} 70% 45%),hsl(${(hue(best.id) + 35) % 360} 65% 20%))` }} />}
              <span className="tvt-shade" />
              <span className="lbl">{d.search.bestMatch}</span>
              <span className="tvt-foot">
                <span><b>{best.name}</b><small>{[best.kind === "movie" ? d.common.movie : d.common.tv, best.year, gn(best)].filter(Boolean).join(" · ")}</small></span>
                {best.score != null && <span className="sbest-sc mono" style={{ color: tone(best.score) }}>{best.score}%</span>}
              </span>
            </Link>
            <div className="sbest-foot">
              {bp ? (() => { const st = platformStyle(bp.name); return (
                <span className="sbest-p">
                  {bp.logo_path ? <img src={img(bp.logo_path, "w92")!} alt="" /> : <span style={{ background: st.color }}>{st.short}</span>}
                  <span><b>{bp.name}</b><small>{mineP ? d.search.inMine : ({ flatrate: d.title.flatrate, free: d.title.free, ads: d.title.ads } as Record<string, string>)[bp.type] ?? ""}</small></span>
                </span>
              ); })() : <span className="sbest-p"><span><small>{d.search.notStreaming}</small></span></span>}
              <span className="rbell"><FollowButton titleId={best.id} name={best.name} initial={fol.has(best.id)} variant="icon" hint={followHint(best, lang)} kind={best.kind} /></span>
            </div>
          </section>
        )}
        {more.length > 0 && (
          <section className="tile w4 sres">
            <div className="sh"><h2>{d.search.more} <small className="muted mono">{more.length}</small></h2></div>
            <RankList rows={more} lang={lang} type="best" ranked={false} followed={fol} genres={gm} />
          </section>
        )}
        {people.length > 0 && (
          <section className="tile w4">
            <span className="lbl">{d.search.people}</span>
            <div className="cast">
              {people.map((p) => (
                <Link key={p.id} href={personHref(lang, p)} className="person">
                  {p.profile_path ? <img className="av" src={img(p.profile_path, "w185")!} alt="" loading="lazy" />
                    : <span className="av avx">{p.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>}
                  {p.name}
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );

}
