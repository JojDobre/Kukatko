import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { sql } from "@/lib/db";
import { deviceId } from "@/lib/device";
import { ensurePerson } from "@/lib/sync";
import { tmdbConfigured } from "@/lib/tmdb";
import Link from "next/link";
import { card, followedIds, type Card } from "@/lib/queries";
import { fmtDate, img, todayISO } from "@/lib/format";
import { fmt } from "@/lib/i18n";
import { page, personHref, titleHref } from "@/lib/page";
import { alternates } from "@/lib/seo";
import Poster, { Fallback, followHint } from "@/components/Poster";
import FollowButton from "@/components/FollowButton";
import Clamp from "@/components/detail/Clamp";
import { ShareBtn } from "@/components/detail/HeroActions";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ lang: string; slug: string }> };

type Credit = { kind: "tv" | "movie"; tmdb_id: number; name: string; character: string | null; year: number | null; poster_path?: string | null; popularity?: number; job?: string; date?: string | null };
type Person = { id: number; name: string; slug: string; profile_path: string | null; birthday: string | null; deathday: string | null;
  birthplace: string | null; known_for: string | null; bio: Record<string, string>; credits: Credit[] };

const CREW_WORDS = /^(Director|Creator|Screenplay|Writer)(,|$)/;
/** Starší formát filmografie nemá `job`: réžiu poznáme podľa textu v `character`. */
const isCrew = (c: Credit) => (c.job ? c.job !== "Acting" : CREW_WORDS.test(c.character ?? ""));

async function load(slug: string) {
  const id = Number(slug.split("-")[0]);
  if (!Number.isInteger(id) || id <= 0) notFound();
  if (tmdbConfigured()) await ensurePerson(id);
  const [p] = await sql<Person[]>`SELECT * FROM people WHERE id = ${id}`;
  if (p) return p;
  // Bez TMDB kľúča (alebo keď TMDB nevie): poskladáme aspoň meno a tituly z našej databázy.
  const rows = await sql<{ name: string; profile_path: string | null; kind: string; tmdb_id: number; title: string; year: number | null; character: string | null }[]>`
    SELECT c->>'name' AS name, c->>'profile_path' AS profile_path, t.kind, t.tmdb_id, t.original_name AS title, t.year, c->>'character' AS character
    FROM titles t, jsonb_array_elements(t."cast") c WHERE (c->>'id')::int = ${id}`;
  if (!rows.length) notFound();
  return { id, name: rows[0].name, slug: "", profile_path: rows[0].profile_path, birthday: null, deathday: null, birthplace: null, known_for: "Acting", bio: {},
    credits: rows.map((r) => ({ kind: r.kind as Credit["kind"], tmdb_id: r.tmdb_id, name: r.title, character: r.character, year: r.year, job: "Acting" })) } as Person;
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, d } = await page(params);
  const p = await load((await params).slug);
  const bio = p.bio[lang] ?? p.bio.en;
  return {
    title: p.name,
    description: (bio ?? fmt(d.person.metaDesc, { name: p.name })).slice(0, 158),
    alternates: alternates(lang, () => `/person/${p.id}${p.slug ? `-${p.slug}` : ""}`),
    openGraph: { images: p.profile_path ? [img(p.profile_path, "h632")!] : [] },
  };
}

export default async function PersonPage({ params }: P) {
  const { lang, d, ctx } = await page(params);
  const { slug } = await params;
  const p = await load(slug);
  if (p.slug && slug !== `${p.id}-${p.slug}`) permanentRedirect(personHref(lang, p));
  const dev = await deviceId();
  // Ktoré z jeho titulov máme v katalógu (a teda vieme, kde sa dajú pozrieť).
  const keys = p.credits.map((c) => `${c.kind}:${c.tmdb_id}`);
  const [known, fol, seenIds] = await Promise.all([
    keys.length ? sql<(Card & { in_region: boolean })[]>`SELECT ${card(ctx)}, (${ctx.region} = ANY(t.regions)) AS in_region
      FROM titles t WHERE (t.kind || ':' || t.tmdb_id) = ANY(${keys}::text[])
      ORDER BY (${ctx.region} = ANY(t.regions)) DESC, t.popularity DESC` : Promise.resolve([] as (Card & { in_region: boolean })[]),
    followedIds(dev),
    dev && keys.length ? sql<{ title_id: number }[]>`SELECT DISTINCT w.title_id FROM watched w JOIN titles t ON t.id = w.title_id
      WHERE w.device_id = ${dev} AND (t.kind || ':' || t.tmdb_id) = ANY(${keys}::text[])` : Promise.resolve([] as { title_id: number }[]),
  ]);
  const byKey = new Map(known.map((k) => [`${k.kind}:${k.tmdb_id}`, k]));
  const bio = p.bio[lang] ?? p.bio.en;
  const director = !!p.known_for && p.known_for !== "Acting";
  const role = p.known_for ? (d.dt.role as Record<string, string>)[p.known_for] ?? p.known_for : null;
  const crewCredits = p.credits.filter(isCrew);
  const actCredits = p.credits.filter((c) => !isCrew(c) && !/^(self|himself|herself)\b/i.test(c.character ?? ""));
  const roles = [...new Set(crewCredits.flatMap((c) => (c.character ?? "").split(", ")).filter(Boolean))].map((j) => (d.dt.jobs as Record<string, string>)[j]).filter(Boolean);
  const badges = director ? [...new Set([role, ...roles.slice(0, 2).map((r) => r.charAt(0).toUpperCase() + r.slice(1))])].filter(Boolean).slice(0, 2) : [role].filter(Boolean);
  const scored = known.filter((k) => k.score != null);
  const avg = scored.length ? Math.round(scored.reduce((a, k) => a + k.score!, 0) / scored.length) : null;
  const total = director ? crewCredits.length || p.credits.length : p.credits.length;
  const now = known.filter((k) => k.in_region && k.providers.length > 0).slice(0, 12);
  const knownFor = [...p.credits].filter((c) => (director ? isCrew(c) : !isCrew(c)) && (c.poster_path || byKey.has(`${c.kind}:${c.tmdb_id}`)))
    .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0)).slice(0, 6);
  const today = todayISO();
  const age = p.birthday ? yearsBetween(p.birthday, p.deathday ?? today) : null;
  const photo = p.profile_path ? img(p.profile_path, "h632") : null;
  const sortByDate = (a: Credit, b: Credit) => (b.date ?? (b.year ? `${b.year}` : "9999")).localeCompare(a.date ?? (a.year ? `${a.year}` : "9999"));
  const groups = (director ? [[d.dt.asCrew, crewCredits], [d.dt.asActor, actCredits]] : [[d.dt.asActor, actCredits], [d.dt.asCrew, crewCredits]]) as [string, Credit[]][];
  const ld = { "@context": "https://schema.org", "@type": "Person", name: p.name, birthDate: p.birthday ?? undefined, deathDate: p.deathday ?? undefined,
    birthPlace: p.birthplace ?? undefined, image: photo ?? undefined, description: bio?.slice(0, 300) };
  const jobOf = (c: Credit) => (isCrew(c) ? (c.character ?? "").split(", ").map((j) => (d.dt.jobs as Record<string, string>)[j] ?? j).join(", ") : c.character);
  const long = (x: string) => fmtDate(x, lang, { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="bento detail">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <section className={`dhero2 w4 phero2${photo ? "" : " nophoto"}`}>
        {photo ? <img className="bd" src={photo} alt={p.name} fetchPriority="high" /> : <span className="pinit" aria-hidden="true">{p.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>}
        <div className="hacts"><ShareBtn title={p.name} /></div>
        <div className="htext">
          <div className="hbadges">{badges.map((b) => <span key={b} className="kind">{b}</span>)}</div>
          <h1>{p.name}</h1>
          <p className="meta">{[p.birthday ? `${long(p.birthday)}${age != null && !p.deathday ? ` · ${fmt(d.dt.age, { n: age })}` : ""}` : null, p.birthplace].filter(Boolean).join(" · ")}</p>
        </div>
      </section>

      <div className="tile w4 rline">
        <span className="rcell"><b className="mono">{total}</b><small>{director ? d.dt.pFilms : d.dt.pTitles}</small></span>
        <span className="rcell"><b className="mono">{known.length}</b><small>{d.dt.pInApp}</small></span>
        <span className="rcell"><b className="mono">{avg != null ? `${avg}%` : "–"}</b><small>{d.dt.pAvg}</small></span>
        <span className="rcell"><b className="mono">{seenIds.length}</b><small>{d.dt.pSeen}</small></span>
      </div>

      <div className="tile w2">
        <span className="lbl">{d.dt.bio}</span>
        {bio ? <Clamp text={bio} lines={6} className="prose bio" /> : <p className="muted">{d.person.noBio}</p>}
      </div>

      <div className="tile w2">
        <span className="lbl">{d.dt.info}</span>
        <dl className="facts">
          {role && <><dt>{d.person.knownFor}</dt><dd>{role}</dd></>}
          {p.birthday && <><dt>{d.person.born}</dt><dd>{long(p.birthday)}{age != null && !p.deathday ? ` (${fmt(d.dt.age, { n: age })})` : ""}</dd></>}
          {p.deathday && <><dt>{d.person.died}</dt><dd>{long(p.deathday)}{age != null ? ` (${fmt(d.dt.age, { n: age })})` : ""}</dd></>}
          {p.birthplace && <><dt>{d.person.birthplace}</dt><dd>{p.birthplace}</dd></>}
          {roles.length > 0 && <><dt>{d.dt.creators}</dt><dd>{[...new Set(roles)].join(", ")}</dd></>}
        </dl>
      </div>

      {now.length > 0 && (
        <div className="tile w4">
          <div className="lbl"><span>{d.dt.watchNow}</span><span>{now.length}</span></div>
          <div className="posters row">{now.map((s) => <Poster key={s.id} s={s} lang={lang} followed={fol.has(s.id)} />)}</div>
        </div>
      )}

      {knownFor.length > 0 && (
        <div className="tile w4">
          <div className="lbl"><span>{d.dt.knownFrom}</span></div>
          <div className="kfrom">
            {knownFor.map((c) => {
              const k = byKey.get(`${c.kind}:${c.tmdb_id}`);
              const pic = img(k?.poster_path ?? c.poster_path, "w342");
              const inner = (<>
                <span className="kfimg">{pic ? <img src={pic} alt="" loading="lazy" /> : <Fallback id={c.tmdb_id} />}</span>
                <b>{k?.name ?? c.name}</b><small className="muted">{[c.year, jobOf(c)].filter(Boolean).join(" · ")}</small>
              </>);
              return k ? <Link key={`${c.kind}${c.tmdb_id}`} prefetch={false} href={titleHref(lang, k)} className="kf">{inner}</Link> : <span key={`${c.kind}${c.tmdb_id}`} className="kf">{inner}</span>;
            })}
          </div>
        </div>
      )}

      {p.credits.length > 0 && (
        <div className="tile w4">
          <div className="lbl"><span>{d.dt.filmography}</span><span>{p.credits.length}</span></div>
          {groups.filter(([, list]) => list.length > 0).map(([title, list]) => (
            <div key={title} className="fgroup">
              <h3>{title} <small className="mono muted">{list.length}</small></h3>
              <ul className="flist">
                {[...list].sort(sortByDate).map((c) => {
                  const k = byKey.get(`${c.kind}:${c.tmdb_id}`);
                  const soon = c.date ? c.date > today : !c.year;
                  const job = jobOf(c);
                  return (
                    <li key={`${c.kind}${c.tmdb_id}${c.job}`}>
                      <span className="mono muted fy">{c.year ?? "—"}</span>
                      <span className="fn">
                        {k ? <Link prefetch={false} href={titleHref(lang, k)}>{k.name}</Link> : <span>{c.name}</span>}
                        {job && <small className="muted"> · {job}</small>}
                      </span>
                      {soon && <span className="chipday hot">{d.dt.announced}</span>}
                      {k && soon && <FollowButton titleId={k.id} name={k.name} initial={fol.has(k.id)} variant="icon" hint={followHint(k, lang)} />}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function yearsBetween(a: string, b: string) {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return y2 - y1 - (m2 < m1 || (m2 === m1 && d2 < d1) ? 1 : 0);
}
