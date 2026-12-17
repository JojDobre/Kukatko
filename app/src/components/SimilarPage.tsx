import Link from "next/link";
import { selectedPlats, userRegion } from "@/lib/prefs";
import { genreMap, texts, type TitleFull } from "@/lib/queries";
import { similarTo, type SimilarFilter } from "@/lib/detail";
import { img, tone } from "@/lib/format";
import { dict, fmt } from "@/lib/i18n";
import type { Lang } from "@/lib/locales";
import { platformStyle } from "@/lib/platforms";
import { titleHref } from "@/lib/links";
import { alternates } from "@/lib/seo";
import { Fallback } from "./Poster";

export function similarMetadata(t: TitleFull, lang: Lang, filtered = false) {
  const d = dict(lang).similar;
  const name = texts(t, lang).name;
  return {
    title: fmt(t.kind === "movie" ? d.titleMovie : d.titleTv, { name }),
    description: fmt(d.metaDesc, { name }),
    alternates: alternates(lang, (l) => `/${t.kind}/${t.tmdb_id}-${texts(t, l).slug}/similar`),
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

const FILTERS: SimilarFilter[] = ["all", "tv", "movie", "mine"];
export const isSimilarFilter = (s: unknown): s is SimilarFilter => typeof s === "string" && (FILTERS as string[]).includes(s);

/** „Podobné ako X“: hlavička s plagátom, filtre a mriežka s dôvodom, prečo je titul podobný. */
export default async function SimilarPage({ t, lang, filter = "all" }: { t: TitleFull; lang: Lang; filter?: SimilarFilter }) {
  const d = dict(lang);
  const tx = texts(t, lang);
  const region = await userRegion(lang);
  const ctx = { lang, region };
  const plats = await selectedPlats(region);
  const f: SimilarFilter = filter === "mine" && !plats.length ? "all" : filter;
  const [rows, gm] = await Promise.all([
    similarTo(t, ctx, { limit: 36, kind: f === "tv" || f === "movie" ? f : "all", providers: f === "mine" ? plats : [] }),
    genreMap(lang),
  ]);
  const base = titleHref(lang, { kind: t.kind, tmdb_id: t.tmdb_id, slug: tx.slug });
  const labels: Record<SimilarFilter, string> = { all: d.dt.allKinds, tv: d.common.tvs, movie: d.common.movies, mine: d.dt.mine };
  const ld = { "@context": "https://schema.org", "@type": "ItemList", itemListElement: rows.slice(0, 20).map((r, i) => ({ "@type": "ListItem", position: i + 1, name: r.name })) };
  const poster = img(t.poster_path, "w185");
  return (
    <div className="bento detail">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <Link href={base} className="tile w4 simhead">
        <span className="simposter">{poster ? <img src={poster} alt="" /> : <Fallback id={t.id} />}</span>
        <span>
          <small className="lbl">{d.dt.similarTo}</small>
          <h1>{tx.name}</h1>
          <small className="muted">{fmt(d.similar.back, { name: tx.name })}</small>
        </span>
      </Link>
      <nav className="w4 simf" aria-label={d.filters.title}>
        {FILTERS.filter((x) => x !== "mine" || plats.length > 0).map((x) => (
          <Link key={x} href={x === "all" ? `${base}/similar` : `${base}/similar?f=${x}`} scroll={false} replace className={`qchip${x === f ? " on" : ""}`} aria-current={x === f ? "page" : undefined}>
            {labels[x]}
          </Link>
        ))}
      </nav>
      <div className="tile w4">
        {rows.length ? (
          <div className="cgrid">
            {rows.map((s, i) => {
              const src = img(s.poster_path, "w342");
              const p = s.providers[0];
              const st = p ? platformStyle(p.name) : null;
              const reason = s.shared.map((g) => gm[`${s.kind}:${g}`]).filter(Boolean).slice(0, 2).join(" · ");
              return (
                <Link key={s.id} prefetch={false} href={titleHref(lang, s)} className="ccell">
                  <span className="ccell-img">
                    <Fallback id={s.id} />
                    {src && <img src={src} alt="" loading={i < 6 ? "eager" : "lazy"} />}
                    {s.score != null && <span className="sc"><i style={{ background: tone(s.score) }} />{s.score}%</span>}
                    {st && <span className="pl" style={{ background: st.color }} title={p!.name}>{st.short}</span>}
                  </span>
                  <b className="ctitle">{s.name}</b>
                  <small className="muted creason">{reason || (s.kind === "movie" ? d.common.movie : d.common.tv)}</small>
                </Link>
              );
            })}
          </div>
        ) : <div className="empty">{d.catalog.empty}</div>}
      </div>
    </div>
  );
}
