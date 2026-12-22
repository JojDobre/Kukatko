import Link from "next/link";
import AdSlot from "@/components/AdSlot";
import SponsorCell from "@/components/ads/SponsorCell";
import { SORTS } from "@/lib/sorts";
import { metricValue, Thumb, followHint } from "@/components/Poster";
import Filters, { ViewToggle } from "@/components/Filters";
import { catalogQuery } from "@/lib/catalogUrl";
import FollowButton from "@/components/FollowButton";
import { hue, img, tone } from "@/lib/format";
import { platformStyle } from "@/lib/platforms";
import { titleHref } from "@/lib/links";
import { Layers } from "@/components/icons";
import type { CatalogData } from "./catalog.load";
import type { ScreenProps } from "./types";


export default function CatalogView({ data, lang, d, ctx, h }: ScreenProps<CatalogData>) {
  const { pg, mine, view, rows, total, provs, genres, langs, fol, premium, sponsor, metric, pages, state } = data;

  const link = (p: number) => {
    const q = catalogQuery(state);
    return h(`/catalog${p > 1 ? `${q ? `${q}&` : "?"}page=${p}` : q}`);
  };

  const meta = (s: (typeof rows)[number]) => [s.kind === "tv" ? d.common.tv : d.common.movie, s.year].filter(Boolean).join(" · ");
  return (
    <div className="bento">
      <div className="tile w4 cat2">
        <div className="cat2-head">
          <h1>{d.catalog.title}<small>{total}</small></h1>
          <span className="cat2-r"><Link className="btn soft" href={h("/sagas")}><Layers />{d.saga.title}</Link><ViewToggle state={state} /></span>
        </div>
        <Filters state={state} sorts={Object.keys(SORTS)} providers={provs} selected={mine} region={ctx.region} genres={genres} languages={langs} />
        {!rows.length ? <div className="empty">{d.catalog.empty}</div> : view === "grid" ? (
          <div className="cgrid">
            {rows.map((s, i) => {
              const m = metricValue(s, metric);
              const p = s.providers[0];
              const src = img(s.poster_path, "w342");
              const cell = (
                <Link key={s.id} prefetch={false} href={titleHref(lang, s)} className="ccell">
                  <span className="ccell-img">
                    <span aria-hidden="true" style={{ position: "absolute", inset: 0, background: `linear-gradient(150deg,hsl(${hue(s.id)} 70% 50%),hsl(${(hue(s.id) + 35) % 360} 65% 24%))` }} />
                    {src && <img src={src} alt="" loading={i < 9 ? "eager" : "lazy"} decoding="async" />}
                    <span className="sc"><i style={{ background: tone(m.v) }} />{m.text}</span>
                    {p && <span className="pl" style={{ background: platformStyle(p.name).color }}>{platformStyle(p.name).short}</span>}
                  </span>
                  <b>{s.name}</b>
                  <small>{meta(s)}</small>
                </Link>
              );
              return sponsor && i === 2 ? [<SponsorCell key="sponsor" p={sponsor} label={d.promo.sponsor} />, cell] : cell;
            })}
          </div>
        ) : (
          <div className="clist">
            {rows.map((s) => {
              const m = metricValue(s, metric);
              const p = s.providers[0];
              return (
                <div key={s.id} className="crow">
                  <Link prefetch={false} href={titleHref(lang, s)} className="crow-main">
                    <Thumb s={s} cls="" />
                    <span><b>{s.name}</b><small>{meta(s)}{p && <span className="pl" style={{ background: platformStyle(p.name).color }}>{platformStyle(p.name).short}</span>}</small></span>
                    <b className="mono" style={{ color: tone(m.v) }}>{m.text}</b>
                  </Link>
                  <span className="rbell"><FollowButton titleId={s.id} name={s.name} initial={fol.has(s.id)} variant="icon" hint={followHint(s, lang)} /></span>
                </div>
              );
            })}
          </div>
        )}
        {pages > 1 && (
          <nav className="pager" aria-label={d.catalog.pages}>
            {pg > 1 && <Link className="btn soft" href={link(pg - 1)}>{d.catalog.prev}</Link>}
            <span className="mono muted">{pg} / {pages}</span>
            {pg < pages && <Link className="btn soft" href={link(pg + 1)}>{d.catalog.next}</Link>}
          </nav>
        )}
      </div>
      {rows.length > 0 && <AdSlot variant="page" lang={lang} hidden={premium} />}
    </div>
  );
}
