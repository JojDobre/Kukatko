import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { ensurePerson } from "@/lib/sync";
import { tmdbConfigured } from "@/lib/tmdb";
import { img } from "@/lib/format";
import { fmt } from "@/lib/i18n";
import { page } from "@/lib/page";
import { alternates } from "@/lib/seo";
import PersonView from "@/screens/person";
import { loadPerson } from "@/screens/person.load";
import type { RouteParams } from "@/screens/types";
export const dynamic = "force-dynamic";
type P = { params: Promise<{ lang: string; slug: string }> };

type Credit = { kind: "tv" | "movie"; tmdb_id: number; name: string; character: string | null; year: number | null; poster_path?: string | null; popularity?: number; job?: string; date?: string | null };
type Person = { id: number; name: string; slug: string; profile_path: string | null; birthday: string | null; deathday: string | null;
  birthplace: string | null; known_for: string | null; bio: Record<string, string>; credits: Credit[] };

const CREW_WORDS = /^(Director|Creator|Screenplay|Writer)(,|$)/;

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
  const pc = await page(params);
  return <PersonView {...pc} data={await loadPerson(pc, (await params) as RouteParams, {})} />;
}
