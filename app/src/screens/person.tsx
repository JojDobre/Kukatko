import Link from "next/link";
import { fmtDate, img } from "@/lib/format";
import { fmt } from "@/lib/i18n";
import { titleHref } from "@/lib/links";
import Poster, { Fallback, followHint } from "@/components/Poster";
import FollowButton from "@/components/FollowButton";
import Clamp from "@/components/detail/Clamp";
import { ShareBtn } from "@/components/detail/HeroActions";
import type { PersonData } from "./person.load";
import type { ScreenProps } from "./types";

type P = { params: Promise<{ lang: string; slug: string }> };

type Credit = { kind: "tv" | "movie"; tmdb_id: number; name: string; character: string | null; year: number | null; poster_path?: string | null; popularity?: number; job?: string; date?: string | null };
type Person = { id: number; name: string; slug: string; profile_path: string | null; birthday: string | null; deathday: string | null;
  birthplace: string | null; known_for: string | null; bio: Record<string, string>; credits: Credit[] };

const CREW_WORDS = /^(Director|Creator|Screenplay|Writer)(,|$)/;
/** Starší formát filmografie nemá `job`: réžiu poznáme podľa textu v `character`. */
const isCrew = (c: Credit) => (c.job ? c.job !== "Acting" : CREW_WORDS.test(c.character ?? ""));

export default function PersonView({ data, lang, d, ctx, h }: ScreenProps<PersonData>) {
  const { p, known, fol, seenIds, byKey, bio, director, role, roles, badges, avg, total, now, knownFor, today, age, photo, groups, ld } = data;

  const sortByDate = (a: Credit, b: Credit) => (b.date ?? (b.year ? `${b.year}` : "9999")).localeCompare(a.date ?? (a.year ? `${a.year}` : "9999"));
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
