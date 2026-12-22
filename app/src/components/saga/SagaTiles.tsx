import Link from "next/link";
import type { SagaTile } from "@/lib/sagas";
import { img } from "@/lib/format";
import { dict, fmt, plural } from "@/lib/i18n";
import { href, type Lang } from "@/lib/locales";
import { sagaPath } from "@/lib/sagaPath";
import { Fallback } from "../Poster";

/** Mriežka sérií: vejár plagátov, názov, počet dielov, prípadne vlastný postup. */
export default function SagaTiles({ rows, lang, done }: { rows: SagaTile[]; lang: Lang; done?: (s: SagaTile) => { w: number; t: number } | null }) {
  const d = dict(lang).saga;
  return (
    <div className="sgrid">
      {rows.map((s) => {
        const p = done?.(s);
        return (
          <Link key={s.id} prefetch={false} href={href(lang, sagaPath(s))} className="sgt">
            <span className="sgt-fan" aria-hidden="true">
              {s.posters.length ? s.posters.map((x, i) => <img key={x} src={img(x, "w185")!} alt="" loading="lazy" className={`f${i}`} />) : <span className="f0"><Fallback id={s.n * 37 + s.name.length} /></span>}
            </span>
            <b>{s.name}</b>
            <small className="muted">{p ? fmt(d.progress, p) : plural(d.parts, s.n, lang)}</small>
            {p && <span className="bar"><i style={{ width: `${Math.min(100, Math.round((p.w / Math.max(1, p.t)) * 100))}%` }} /></span>}
          </Link>
        );
      })}
    </div>
  );
}
