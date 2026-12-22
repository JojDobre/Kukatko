import Link from "next/link";
import SagaSearch from "@/components/saga/SagaSearch";
import SagaTiles from "@/components/saga/SagaTiles";
import type { SagasData } from "./sagas.load";
import type { ScreenProps } from "./types";

export default function SagasView({ data, lang, d, h }: ScreenProps<SagasData>) {
  const { q, page, pages, worlds, started, rows, total, done } = data;
  const t = d.saga;
  const link = (p: number) => h(`/sagas?${new URLSearchParams({ ...(q ? { q } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`.replace(/\?$/, ""));
  const prog = (s: { id: string; n: number }) => (done[s.id] ? { w: done[s.id], t: s.n } : null);
  return (
    <div className="bento">
      <section className="tile w4">
        <div><h1 className="sg-h1">{t.title}</h1><p className="muted">{t.intro}</p></div>
        <SagaSearch initial={q} />
      </section>
      {started.length > 0 && <section className="tile w4"><div className="cathead"><h2>{t.started}</h2></div>
        <SagaTiles rows={started} lang={lang} done={(s) => { const x = started.find((y) => y.id === s.id)!; return { w: x.done, t: x.n }; }} /></section>}
      {worlds.length > 0 && <section className="tile w4"><div className="cathead"><h2>{t.worlds}</h2></div><SagaTiles rows={worlds} lang={lang} done={prog} /></section>}
      {(q || rows.length > 0) && (
        <section className="tile w4">
          <div className="cathead"><h2>{q ? t.results : t.all}<small>{total}</small></h2></div>
          {rows.length ? <SagaTiles rows={rows} lang={lang} done={prog} /> : <p className="empty">{t.none}</p>}
          {pages > 1 && (
            <nav className="pager" aria-label={t.all}>
              {page > 1 && <Link className="btn soft" href={link(page - 1)} rel="prev">←</Link>}
              <span className="mono">{page} / {pages}</span>
              {page < pages && <Link className="btn soft" href={link(page + 1)} rel="next">→</Link>}
            </nav>
          )}
        </section>
      )}
    </div>
  );
}
