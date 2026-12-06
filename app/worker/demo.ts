/**
 * Ukážkové dáta na vývoj bez TMDB kľúča (npm run seed:demo).
 * Hodnotenia, dátumy a platformy sú vymyslené. Na ostrom serveri nespúšťať.
 * Zmažeš ich: DELETE FROM titles WHERE tmdb_id > 900000;
 */
import { sql } from "../src/lib/db";
import { addDaysISO, slugify, todayISO } from "../src/lib/format";
import { LANGS, REGIONS } from "../src/lib/locales";
import { upsertTitle } from "../src/lib/sync";
import type { TitleRow } from "../src/lib/tmdb";

const P = {
  netflix: { id: 8, name: "Netflix" }, hbo: { id: 1899, name: "HBO Max" }, disney: { id: 337, name: "Disney Plus" },
  sky: { id: 1773, name: "SkyShowtime" }, voyo: { id: 1789, name: "Voyo" }, prime: { id: 119, name: "Amazon Prime Video" },
  apple: { id: 350, name: "Apple TV+" },
} as const;
type PK = keyof typeof P;

// [názov, rok, žánre TMDB, platformy, imdb, tmdb, rt, sezóny, ďalšia epizóda o X dní, popis, herci]
type Tv = [string, number, number[], PK[], number, number, number | null, number, number | null, string, string[]];
const TV: Tv[] = [
  ["Severance", 2022, [18, 9648, 10765], ["apple"], 8.7, 8.4, 96, 2, 3, "Zamestnanci firmy Lumon podstúpili zákrok, ktorý oddelí pracovné spomienky od súkromných.", ["Adam Scott", "Britt Lower", "Zach Cherry"]],
  ["The Last of Us", 2023, [18, 10765], ["hbo"], 8.6, 8.6, 93, 2, null, "Dvadsať rokov po pandémii prepašuje Joel štrnásťročnú Ellie cez rozpadnuté Spojené štáty.", ["Pedro Pascal", "Bella Ramsey"]],
  ["Shōgun", 2024, [18, 10768], ["disney"], 8.6, 8.5, 99, 1, 12, "Japonsko roku 1600. Lord Toranaga bojuje o prežitie proti rade regentov.", ["Hiroyuki Sanada", "Anna Sawai"]],
  ["Wednesday", 2022, [35, 9648], ["netflix"], 8.0, 8.5, 72, 2, null, "Wednesday Addamsová nastupuje na akadémiu Nevermore a vyšetruje sériu vrážd.", ["Jenna Ortega", "Emma Myers"]],
  ["The Bear", 2022, [18, 35], ["disney"], 8.5, 8.2, 94, 4, 1, "Mladý šéfkuchár sa vráti do Chicaga, aby zachránil rodinný bufet.", ["Jeremy Allen White", "Ayo Edebiri"]],
  ["Slow Horses", 2022, [80, 18], ["apple"], 8.1, 8.0, 96, 5, 5, "Agenti MI5, ktorí zlyhali, končia v zabudnutej kancelárii Slough House.", ["Gary Oldman", "Jack Lowden"]],
  ["Stranger Things", 2016, [10765, 9648], ["netflix"], 8.7, 8.6, 91, 5, 2, "V mestečku Hawkins zmizne chlapec a jeho priatelia narazia na tajné experimenty.", ["Millie Bobby Brown", "Winona Ryder"]],
  ["Ordinácia v ružovej záhrade", 2007, [18], ["voyo"], 5.1, 6.0, null, 20, 4, "Lekári a sestry bratislavskej nemocnice riešia náročné prípady.", ["Zdena Studenková", "Kamil Mikulčík"]],
  ["The Boys", 2019, [10759, 35], ["prime"], 8.6, 8.5, 93, 4, 19, "Superhrdinovia zneužívajú svoju moc. Skupina strážcov sa ich rozhodne zastaviť.", ["Karl Urban", "Jack Quaid"]],
  ["Dark", 2017, [10765, 9648], ["netflix"], 8.7, 8.4, 95, 3, null, "Zmiznutie dvoch detí odhalí prepojenie štyroch rodín cez tri generácie.", ["Louis Hofmann", "Lisa Vicari"]],
];
// [názov, rok, žánre, platformy, imdb, tmdb, rt, minúty, popis, réžia, herci]
type Mv = [string, number, number[], PK[], number, number, number | null, number, string, string, string[]];
const MOVIES: Mv[] = [
  ["Oppenheimer", 2023, [18, 36], ["prime"], 8.3, 8.1, 93, 180, "Príbeh fyzika J. Roberta Oppenheimera a vývoja atómovej bomby.", "Christopher Nolan", ["Cillian Murphy", "Emily Blunt"]],
  ["Dune: Part Two", 2024, [878, 12], ["hbo"], 8.5, 8.2, 92, 167, "Paul Atreides sa spojí s Fremenmi a hľadá pomstu.", "Denis Villeneuve", ["Timothée Chalamet", "Zendaya"]],
  ["Barbie", 2023, [35, 12], ["hbo"], 6.8, 7.0, 88, 114, "Barbie a Ken opustia Barbieland a objavia skutočný svet.", "Greta Gerwig", ["Margot Robbie", "Ryan Gosling"]],
  ["Inside Out 2", 2024, [16, 10751], ["disney"], 7.6, 7.6, 91, 96, "V hlave dospievajúcej Riley pribudnú nové emócie.", "Kelsey Mann", ["Amy Poehler", "Maya Hawke"]],
  ["Pelíšky", 1999, [35, 18], ["voyo"], 8.3, 8.0, null, 115, "Vianoce 1967 v dvoch rodinách, ktoré žijú v jednom dome.", "Jan Hřebejk", ["Jiří Kodet", "Miroslav Donutil"]],
  ["Dune", 2021, [878, 12], ["hbo"], 8.0, 7.8, 83, 155, "Mladý Paul Atreides prichádza s rodinou na nebezpečnú púštnu planétu Arrakis.", "Denis Villeneuve", ["Timothée Chalamet", "Rebecca Ferguson"]],
  ["Poor Things", 2023, [878, 10749], ["disney"], 7.8, 7.7, 92, 141, "Mladá žena oživená výstredným vedcom spoznáva svet.", "Yorgos Lanthimos", ["Emma Stone", "Mark Ruffalo"]],
];

const providersFor = (plats: PK[]) => {
  const list = plats.map((p) => ({ ...P[p], logo_path: null, type: "flatrate" }));
  return Object.fromEntries(REGIONS.map((r) => [r, list]));
};

function i18n(name: string, overview: string) {
  const out: TitleRow["i18n"] = {};
  for (const l of LANGS) out[l] = { name, overview: l === "sk" || l === "cs" ? overview : `Demo: ${overview}`, tagline: null, slug: slugify(name) };
  return out;
}

export async function seedDemo() {
  const today = todayISO();
  const ids: number[] = [];
  let n = 0;
  for (const [name, year, genres, plats, imdb, tmdb, rt, seasons, next, overview, cast] of TV) {
    n++;
    const providers = providersFor(plats);
    const nextSeason = next != null ? seasons + (n % 3 === 0 ? 1 : 0) : null;
    const nextEpNum = next != null ? (n % 3 === 0 ? 1 : 3 + (n % 5)) : null;
    const nextEp = next != null ? { season: nextSeason!, episode: nextEpNum!, name: "", air_date: addDaysISO(today, next) } : null;
    const lastEp = nextEp && nextEp.episode > 1 ? { season: nextEp.season, episode: nextEp.episode - 1, name: "", air_date: addDaysISO(today, next! - 7) } : null;
    const row: TitleRow = {
      kind: "tv", tmdb_id: 900000 + n, original_name: name, original_language: "en", i18n: i18n(name, overview),
      poster_path: null, backdrop_path: null, release_date: `${year}-01-15`, year, status: next != null ? "Returning Series" : "Ended",
      genre_ids: genres, seasons: nextSeason ?? seasons, episodes: seasons * 8, runtime: 50, creators: [n % 2 ? "Demo Tvorca" : "Iný Tvorca"],
      cast: cast.map((c, i) => ({ id: 990000 + n * 10 + i, name: c, character: null, profile_path: null })),
      providers, provider_keys: Object.entries(providers).flatMap(([r, l]) => l.map((p) => `${r}:${p.id}`)), regions: Object.keys(providers),
      watch_links: {}, trailers: {}, next_ep: nextEp, next_air_date: nextEp?.air_date ?? null, last_ep: lastEp,
      popularity: 100 - n * 3, tmdb_rating: tmdb, tmdb_votes: 500, imdb_id: `tt${900000 + n}`,
      crew: [{ id: 996000 + n, name: n % 2 ? "Demo Tvorca" : "Iný Tvorca", jobs: ["Creator", "Writer"] }],
      videos: n === 2 ? [{ key: "uLtkt8BonwM", name: "Official Trailer", type: "Trailer", lang: "en" }, { key: "_zHPsmXCjB0", name: "Season 2 Teaser", type: "Teaser", lang: "en" }] : [],
      collection: null, recs: [], ext_reviews: [{ author: "filmfan42", rating: 8, body: "A thoughtful, well-acted story that rewards patience. The second half is especially strong.", url: null, date: "2025-03-02", lang: "en" }],
    };
    const id = await upsertTitle(row);
    ids.push(id);
    await sql`UPDATE titles SET imdb_rating = ${imdb}, rt_rating = ${rt}, user_avg = ${Math.min(10, imdb + 0.2)}, user_count = 12,
      seasons_synced_at = now() WHERE id = ${id}`;
    // Epizódy: posledné tri sezóny po 8 dieloch.
    const lastSeason = nextSeason ?? seasons;
    for (let s = Math.max(1, lastSeason - 2); s <= lastSeason; s++) {
      for (let e = 1; e <= 8; e++) {
        const offset = nextEp && s === nextEp.season ? next! + (e - nextEp.episode) * 7 : -((lastSeason - s + 1) * 400) + e * 7;
        await sql`INSERT INTO episodes (title_id, season, episode, air_date, runtime, names)
          VALUES (${id}, ${s}, ${e}, ${addDaysISO(today, offset)}, 50, ${sql.json({ sk: `Epizóda ${e}`, en: `Episode ${e}` })})
          ON CONFLICT DO NOTHING`;
      }
    }
  }
  n = 0;
  for (const [name, year, genres, plats, imdb, tmdb, rt, runtime, overview, director, cast] of MOVIES) {
    n++;
    const providers = providersFor(plats);
    const row: TitleRow = {
      kind: "movie", tmdb_id: 900100 + n, original_name: name, original_language: name === "Pelíšky" ? "cs" : "en", i18n: i18n(name, overview),
      poster_path: null, backdrop_path: null, release_date: `${year}-07-01`, year, status: "Released", genre_ids: genres,
      seasons: null, episodes: null, runtime, creators: [director],
      cast: cast.map((c, i) => ({ id: 991000 + n * 10 + i, name: c, character: null, profile_path: null })),
      providers, provider_keys: Object.entries(providers).flatMap(([r, l]) => l.map((p) => `${r}:${p.id}`)), regions: Object.keys(providers),
      watch_links: {}, trailers: {}, next_ep: null, next_air_date: null, last_ep: null,
      popularity: 90 - n * 4, tmdb_rating: tmdb, tmdb_votes: 800, imdb_id: `tt${900100 + n}`,
      crew: [{ id: 997000 + n, name: director, jobs: ["Director", "Screenplay"] }],
      videos: [], recs: [], ext_reviews: [],
      collection: /^Dune/.test(name) ? { id: 726871, name: "Dune Collection" } : null,
    };
    const id = await upsertTitle(row);
    ids.push(id);
    await sql`UPDATE titles SET imdb_rating = ${imdb}, rt_rating = ${rt}, user_avg = ${Math.min(10, imdb)}, user_count = 8 WHERE id = ${id}`;
  }
  // Filmová séria Duna s ohláseným tretím dielom (ten v katalógu nie je).
  const [dune1] = await sql<{ tmdb_id: number }[]>`SELECT tmdb_id FROM titles WHERE original_name = 'Dune' AND kind = 'movie'`;
  const [dune2] = await sql<{ tmdb_id: number }[]>`SELECT tmdb_id FROM titles WHERE original_name = 'Dune: Part Two' AND kind = 'movie'`;
  if (dune1 && dune2) await sql`UPDATE titles SET collection = ${sql.json({ id: 726871, name: "Dune Collection", parts_at: new Date().toISOString(), parts: [
    { tmdb_id: dune1.tmdb_id, name: "Dune", release_date: "2021-09-15", poster_path: null },
    { tmdb_id: dune2.tmdb_id, name: "Dune: Part Two", release_date: "2024-02-27", poster_path: null },
    { tmdb_id: 1170608, name: "Dune: Part Three", release_date: addDaysISO(today, 12), poster_path: null },
  ] })} WHERE (collection->>'id')::int = 726871`;
  // Ukážkoví ľudia: herec (s ohláseným titulom) a režisér (bez fotky).
  const demoPeople = [
    { id: 990020, name: "Pedro Pascal", known_for: "Acting", birthday: "1975-04-02", birthplace: "Santiago, Chile",
      bio: "Čilsko-americký herec, známy z úloh v seriáloch The Last of Us a The Mandalorian.",
      credits: [
        { kind: "tv", tmdb_id: 900002, name: "The Last of Us", character: "Joel Miller", year: 2023, poster_path: null, popularity: 90, job: "Acting", date: "2023-01-15" },
        { kind: "movie", tmdb_id: 990555, name: "The Fantastic Four: First Steps", character: "Reed Richards", year: 2025, poster_path: null, popularity: 80, job: "Acting", date: "2025-07-23" },
        { kind: "movie", tmdb_id: 990556, name: "Ohlásený film", character: "Hlavná úloha", year: null, poster_path: null, popularity: 10, job: "Acting", date: null },
      ] },
    { id: 997002, name: "Denis Villeneuve", known_for: "Directing", birthday: "1967-10-03", birthplace: "Bécancour, Québec, Kanada",
      bio: "Kanadský režisér a scenárista. Natočil Arrival, Blade Runner 2049 a filmy Duna.",
      credits: [
        { kind: "movie", tmdb_id: 900102, name: "Dune: Part Two", character: "Director, Screenplay", year: 2024, poster_path: null, popularity: 95, job: "Crew", date: "2024-02-27" },
        { kind: "movie", tmdb_id: 900106, name: "Dune", character: "Director, Screenplay", year: 2021, poster_path: null, popularity: 85, job: "Crew", date: "2021-09-15" },
        { kind: "movie", tmdb_id: 1170608, name: "Dune: Part Three", character: "Director", year: Number(addDaysISO(today, 12).slice(0, 4)), poster_path: null, popularity: 70, job: "Crew", date: addDaysISO(today, 12) },
        { kind: "movie", tmdb_id: 990600, name: "Cameo", character: "Self", year: 2019, poster_path: null, popularity: 1, job: "Acting", date: "2019-01-01" },
      ] },
  ];
  for (const p of demoPeople) {
    await sql`INSERT INTO people (id, name, slug, profile_path, birthday, birthplace, known_for, bio, credits, popularity, synced_at)
      VALUES (${p.id}, ${p.name}, ${slugify(p.name)}, null, ${p.birthday}, ${p.birthplace}, ${p.known_for}, ${sql.json({ sk: p.bio })}, ${sql.json(p.credits)}, 50, now())
      ON CONFLICT (id) DO UPDATE SET credits = EXCLUDED.credits, bio = EXCLUDED.bio, synced_at = now()`;
  }
  // Simulované zmeny dostupnosti, aby rebríčky „Nové“ a „Zmizlo“ neboli prázdne.
  await sql`UPDATE availability SET initial = false, first_seen = now() - (random() * interval '10 days')
    WHERE title_id = ANY(${ids.slice(0, 4).concat(ids.slice(-3))}::int[])`;
  await sql`INSERT INTO availability (title_id, region, provider_id, first_seen, last_seen, removed_at, initial)
    SELECT id, r, 8, now() - interval '200 days', now() - interval '3 days', now() - interval '2 days', true
    FROM titles, unnest(${REGIONS}::text[]) r WHERE id = ANY(${[ids[1], ids[ids.length - 2]]}::int[])
    ON CONFLICT DO NOTHING`;
  await sql`INSERT INTO genres (kind, id, lang, name) SELECT * FROM (VALUES
    ('tv', 18, 'sk', 'Dráma'), ('tv', 9648, 'sk', 'Mysteriózny'), ('tv', 10765, 'sk', 'Sci-fi a fantasy'), ('tv', 35, 'sk', 'Komédia'),
    ('tv', 80, 'sk', 'Krimi'), ('tv', 10759, 'sk', 'Akčný a dobrodružný'), ('tv', 10768, 'sk', 'Vojnový a politický'),
    ('movie', 18, 'sk', 'Dráma'), ('movie', 36, 'sk', 'Historický'), ('movie', 878, 'sk', 'Sci-fi'), ('movie', 12, 'sk', 'Dobrodružný'),
    ('movie', 35, 'sk', 'Komédia'), ('movie', 16, 'sk', 'Animovaný'), ('movie', 10751, 'sk', 'Rodinný'), ('movie', 10749, 'sk', 'Romantický'),
    ('tv', 18, 'en', 'Drama'), ('tv', 35, 'en', 'Comedy'), ('movie', 18, 'en', 'Drama'), ('movie', 35, 'en', 'Comedy')
  ) v ON CONFLICT DO NOTHING`;
  // Popisy a hodnotenia epizód (vymyslené), aby stránky epizód neboli prázdne.
  await sql`UPDATE episodes SET overviews = jsonb_build_object('sk', 'Ukážkový popis epizódy ' || episode || '. sezóny ' || season || '.', 'en', 'Demo synopsis.'),
    tmdb_rating = 7 + (episode % 3) * 0.6, tmdb_votes = 25, directors = ARRAY['Demo Režisér'], writers = ARRAY['Demo Scenárista'],
    guests = '[{"id": 995001, "name": "Hosť Ukážkový", "character": "Sused", "profile_path": null}]'::jsonb
    WHERE title_id IN (SELECT id FROM titles WHERE tmdb_id > 900000)`;
  console.log(`Vložených ${TV.length} ukážkových seriálov a ${MOVIES.length} filmov. Zmažeš ich: DELETE FROM titles WHERE tmdb_id > 900000;`);
}
