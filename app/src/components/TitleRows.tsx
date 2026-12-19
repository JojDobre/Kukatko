import Link from "next/link";
import type { Card } from "@/lib/queries";
import { img, tone } from "@/lib/format";
import { dict } from "@/lib/i18n";
import type { Lang } from "@/lib/locales";
import { platformStyle } from "@/lib/platforms";
import { titleHref } from "@/lib/links";
import { Fallback } from "./Poster";

/** Jednoduchý zoznam titulov: plagát, názov, rok a typ, platformy a vpravo skóre (alebo vlastný obsah). */
export default function TitleRows({ rows, lang, right }: { rows: Card[]; lang: Lang; right?: (s: Card) => React.ReactNode }) {
  const d = dict(lang);
  return (
    <ul className="trows">
      {rows.map((s) => (
        <li key={s.id} className="trow">
          <Link prefetch={false} href={titleHref(lang, s)} className="trow-th" aria-hidden="true" tabIndex={-1}>
            <Fallback id={s.id} />{s.poster_path && <img src={img(s.poster_path, "w185")!} alt="" loading="lazy" />}
          </Link>
          <span className="trow-info">
            <Link prefetch={false} href={titleHref(lang, s)} className="trow-name">{s.name}</Link>
            <span className="trow-meta">{[s.kind === "movie" ? d.common.movie : d.common.tv, s.year].filter(Boolean).join(" · ")}</span>
            <span className="pm">{s.providers.filter((p) => p.type !== "buy" && p.type !== "rent").slice(0, 3).map((p) => {
              const st = platformStyle(p.name); return <span key={p.id} className="pl" style={{ background: st.color }} title={p.name}>{st.short}</span>;
            })}</span>
          </span>
          {right ? right(s) : s.score != null && <b className="trow-sc mono" style={{ color: tone(s.score) }}>{s.score} %</b>}
        </li>
      ))}
    </ul>
  );
}
