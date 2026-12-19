import { notFound, permanentRedirect } from "next/navigation";
import { sql } from "@/lib/db";
import { deviceId } from "@/lib/device";
import { ensurePerson } from "@/lib/sync";
import { tmdbConfigured } from "@/lib/tmdb";
import { card, followedIds, type Card } from "@/lib/queries";
import { img, todayISO } from "@/lib/format";
import { personHref } from "@/lib/page";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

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





function yearsBetween(a: string, b: string) {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return y2 - y1 - (m2 < m1 || (m2 === m1 && d2 < d1) ? 1 : 0);
}

export async function loadPerson({ lang, d, ctx, h }: ScreenBase, params: RouteParams, sp: SearchParams) {
    const slug = params.slug;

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
  const groups = (director ? [[d.dt.asCrew, crewCredits], [d.dt.asActor, actCredits]] : [[d.dt.asActor, actCredits], [d.dt.asCrew, crewCredits]]) as [string, Credit[]][];
  const ld = { "@context": "https://schema.org", "@type": "Person", name: p.name, birthDate: p.birthday ?? undefined, deathDate: p.deathday ?? undefined,
    birthPlace: p.birthplace ?? undefined, image: photo ?? undefined, description: bio?.slice(0, 300) };
  return { p, known, fol, seenIds, byKey, bio, director, role, roles, badges, avg, total, now, knownFor, today, age, photo, groups, ld };
}
export type PersonData = Awaited<ReturnType<typeof loadPerson>>;
