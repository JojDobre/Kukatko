import { slugify } from "./format";
import { ALL_LOCALES, COUNTRIES, GLOBAL, LANGS, type Lang } from "./locales";

const BASE = "https://api.themoviedb.org/3";
export type Kind = "tv" | "movie";

function auth(): { headers: Record<string, string>; query: string } {
  const token = process.env.TMDB_TOKEN;
  const key = process.env.TMDB_API_KEY;
  if (token) return { headers: { Authorization: `Bearer ${token}` }, query: "" };
  if (key) return { headers: {}, query: `api_key=${encodeURIComponent(key)}` };
  throw new Error("Chýba TMDB_TOKEN alebo TMDB_API_KEY (pozri .env.example)");
}

export const tmdbConfigured = () => !!(process.env.TMDB_TOKEN || process.env.TMDB_API_KEY);

export async function tmdb<T = any>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  const a = auth();
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
  const url = `${BASE}${path}?${[qs, a.query].filter(Boolean).join("&")}`;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: { Accept: "application/json", ...a.headers }, cache: "no-store" });
    if (res.ok) return (await res.json()) as T;
    if ((res.status === 429 || res.status >= 500) && attempt < 4) {
      const wait = Number(res.headers.get("retry-after") ?? 0) * 1000 || 500 * 2 ** attempt;
      await new Promise((r) => setTimeout(r, wait));
      continue;
    }
    const body = await res.text().catch(() => "");
    const err = new Error(`TMDB ${res.status} ${path}: ${body.slice(0, 200)}`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
}

/** Tituly dostupné na streamovacích službách v regióne, zoradené podľa popularity. */
export function discoverPage(kind: Kind, region: string, page: number) {
  return tmdb<{ page: number; total_pages: number; results: { id: number }[] }>(`/discover/${kind}`, {
    watch_region: region,
    with_watch_monetization_types: "flatrate|free|ads",
    sort_by: "popularity.desc",
    include_adult: "false",
    page,
  });
}

export function titleDetails(kind: Kind, id: number) {
  const vidLangs = [...new Set([...LANGS, "en"])].join(",");
  return tmdb(`/${kind}/${id}`, {
    language: "en-US",
    append_to_response: `credits,${kind === "tv" ? "aggregate_credits," : ""}watch/providers,external_ids,videos,translations,reviews,recommendations`,
    include_video_language: `${vidLangs},null`,
  });
}

export type TmdbEpisode = {
  episode_number: number; name: string; overview?: string; air_date: string | null; runtime: number | null;
  still_path?: string | null; vote_average?: number; vote_count?: number;
  crew?: { job: string; name: string }[]; guest_stars?: { id: number; name: string; character?: string; profile_path?: string | null; order?: number }[];
};

export function seasonDetails(id: number, season: number, lang: Lang) {
  return tmdb<{ episodes: TmdbEpisode[] }>(
    `/tv/${id}/season/${season}`,
    { language: ALL_LOCALES[lang].tmdb },
  );
}

export function collectionDetails(id: number) {
  return tmdb<{ id: number; name: string; parts: { id: number; title: string; release_date?: string; poster_path?: string | null }[] }>(
    `/collection/${id}`, { language: "en-US" });
}

export function genreList(kind: Kind, lang: Lang) {
  return tmdb<{ genres: { id: number; name: string }[] }>(`/genre/${kind}/list`, { language: ALL_LOCALES[lang].tmdb });
}

export function personDetails(id: number) {
  return tmdb(`/person/${id}`, { language: "en-US", append_to_response: "combined_credits,translations" });
}

export type Ep = { season: number; episode: number; name: string; air_date: string | null };
export type Provider = { id: number; name: string; logo_path: string | null; type: string };
export type CrewMember = { id: number; name: string; jobs: string[] };
export type Video = { key: string; name: string; type: string; lang: string | null };
export type Collection = { id: number; name: string; parts: { tmdb_id: number; name: string; release_date: string | null; poster_path: string | null }[] };
export type ExtReview = { author: string; rating: number | null; body: string; url: string | null; date: string | null; lang: string };
export type Texts = { name: string; overview: string | null; tagline: string | null; slug: string };

export type TitleRow = {
  kind: Kind; tmdb_id: number; original_name: string; original_language: string | null;
  i18n: Partial<Record<Lang, Texts>>;
  poster_path: string | null; backdrop_path: string | null; release_date: string | null; year: number | null;
  status: string | null; genre_ids: number[]; seasons: number | null; episodes: number | null; runtime: number | null;
  creators: string[]; cast: { id: number; name: string; character: string | null; profile_path: string | null }[];
  providers: Record<string, Provider[]>; provider_keys: string[]; regions: string[];
  watch_links: Record<string, string>; trailers: Partial<Record<Lang, string>>;
  next_ep: Ep | null; next_air_date: string | null; last_ep: Ep | null;
  popularity: number; tmdb_rating: number | null; tmdb_votes: number; imdb_id: string | null;
  crew: CrewMember[]; videos: Video[]; collection: { id: number; name: string } | null; ext_reviews: ExtReview[]; recs: number[];
};

/** Profesie, ktoré ukazujeme v sekcii Tvorcovia (v tomto poradí). */
export const CREW_JOBS = ["Creator", "Director", "Screenplay", "Writer", "Teleplay", "Story", "Novel", "Characters", "Original Music Composer", "Director of Photography", "Producer"] as const;

/** Tvorcovia s TMDB id a zlúčenými profesiami. Čistá funkcia. */
export function mapCrew(kind: Kind, d: any): CrewMember[] {
  const out = new Map<number, CrewMember>();
  const add = (id: number, name: string, job: string) => {
    if (!id || !name) return;
    const m = out.get(id) ?? { id, name, jobs: [] };
    if (!m.jobs.includes(job)) m.jobs.push(job);
    out.set(id, m);
  };
  if (kind === "tv") for (const c of d.created_by ?? []) add(c.id, c.name, "Creator");
  const rank = (j: string) => { const i = (CREW_JOBS as readonly string[]).indexOf(j); return i < 0 ? 99 : i; };
  const crew = [...(d.credits?.crew ?? [])].filter((c: any) => rank(c.job) < 99 && (c.job !== "Producer" || kind === "movie"));
  crew.sort((a: any, b: any) => rank(a.job) - rank(b.job));
  for (const c of crew) add(c.id, c.name, c.job);
  for (const m of out.values()) m.jobs.sort((a, b) => rank(a) - rank(b));
  return [...out.values()].sort((a, b) => rank(a.jobs[0]) - rank(b.jobs[0])).slice(0, 10);
}

/** Videá z YouTube: najprv trailery, potom ostatné; vlastné jazyky aj angličtina. Čistá funkcia. */
export function mapVideos(d: any, langs: string[]): Video[] {
  const order: Record<string, number> = { Trailer: 0, Teaser: 1, Clip: 2, Featurette: 3, "Behind the Scenes": 4 };
  const ok = new Set([...langs, "en"]);
  return (d.videos?.results ?? [])
    .filter((v: any) => v.site === "YouTube" && v.key && v.type in order && (!v.iso_639_1 || ok.has(v.iso_639_1)))
    .sort((a: any, b: any) => order[a.type] - order[b.type] || Number(!!b.official) - Number(!!a.official) || String(b.published_at ?? "").localeCompare(String(a.published_at ?? "")))
    .filter((v: any, i: number, all: any[]) => all.findIndex((x) => x.key === v.key) === i)
    .slice(0, 12)
    .map((v: any) => ({ key: v.key, name: String(v.name ?? "").slice(0, 120), type: v.type, lang: v.iso_639_1 ?? null }));
}

/** Recenzie z TMDB (krátené na 1500 znakov). Čistá funkcia. */
export function mapReviews(d: any): ExtReview[] {
  return (d.reviews?.results ?? []).slice(0, 8).map((r: any) => {
    const body = String(r.content ?? "").replace(/\r/g, "").trim();
    return {
      author: String(r.author_details?.username || r.author || "TMDB").slice(0, 60),
      rating: typeof r.author_details?.rating === "number" ? r.author_details.rating : null,
      body: body.length > 1500 ? body.slice(0, 1500).replace(/\s+\S*$/, "") + "…" : body,
      url: typeof r.url === "string" && r.url.startsWith("https://") ? r.url : null,
      date: (r.created_at ?? "").slice(0, 10) || null,
      lang: "en",
    };
  }).filter((r: ExtReview) => r.body.length >= 20);
}

const ep = (e: any): Ep | null =>
  e ? { season: e.season_number, episode: e.episode_number, name: e.name ?? "", air_date: e.air_date || null } : null;

/** Preklad z TMDB pre jazyk (pri angličtine uprednostní britskú/americkú verziu). */
function translation(d: any, lang: string): any | null {
  const all: any[] = d.translations?.translations ?? [];
  const hits = all.filter((t) => t.iso_639_1 === lang);
  if (!hits.length) return null;
  const region = (ALL_LOCALES as any)[lang]?.region;
  return (hits.find((t) => t.iso_3166_1 === region) ?? hits.find((t) => t.iso_3166_1 === "US") ?? hits[0]).data ?? null;
}

/** Texty pre jeden jazyk s rozumnými náhradami. */
export function textsFor(d: any, kind: Kind, lang: Lang): Texts {
  const nameKey = kind === "movie" ? "title" : "name";
  const original = (kind === "movie" ? d.original_title : d.original_name) ?? d[nameKey] ?? "";
  const own = translation(d, lang);
  const en = translation(d, "en");
  const chain = [own, ...ALL_LOCALES[lang].fallback.map((l) => translation(d, l)), en];
  // Názov: vlastný preklad, inak originál (ak je v tomto jazyku), inak anglický, inak originál.
  const name =
    own?.[nameKey] ||
    (d.original_language === lang ? original : "") ||
    en?.[nameKey] || d[nameKey] || original || `#${d.id}`;
  const pick = (f: "overview" | "tagline") => chain.find((t) => t?.[f])?.[f] || d[f] || null;
  return { name, overview: pick("overview"), tagline: pick("tagline"), slug: slugify(name) };
}

/** Najviac toľko hercov na titul (stránka „Herci“, filmografia hercov). */
export const CAST_LIMIT = 40;

/**
 * Herci. Pri seriáloch „credits“ obsahuje len aktuálnu sériu (Breaking Bad 8 ľudí),
 * preto berieme „aggregate_credits“ za všetky série, zoradené podľa počtu epizód.
 */
export function mapCast(d: any) {
  const agg: any[] = d.aggregate_credits?.cast ?? [];
  if (agg.length) {
    return [...agg]
      .sort((a, b) => (b.total_episode_count ?? 0) - (a.total_episode_count ?? 0) || a.order - b.order)
      .slice(0, CAST_LIMIT)
      .map((c) => {
        const role = [...(c.roles ?? [])].sort((a: any, b: any) => (b.episode_count ?? 0) - (a.episode_count ?? 0))[0];
        return { id: c.id, name: c.name, character: role?.character || null, profile_path: c.profile_path ?? null };
      });
  }
  return [...(d.credits?.cast ?? [])]
    .sort((a: any, b: any) => a.order - b.order)
    .slice(0, CAST_LIMIT)
    .map((c: any) => ({ id: c.id, name: c.name, character: c.character || null, profile_path: c.profile_path ?? null }));
}

/** Prevedie odpoveď TMDB na riadok tabuľky `titles`. Čistá funkcia, dá sa testovať. */
export function mapTitle(kind: Kind, d: any, langs: Lang[] = LANGS, regions: string[] = COUNTRIES): TitleRow {
  const i18n: TitleRow["i18n"] = {};
  for (const l of langs) i18n[l] = textsFor(d, kind, l);

  const providers: TitleRow["providers"] = {};
  const watch_links: Record<string, string> = {};
  for (const region of regions) {
    const wp = d["watch/providers"]?.results?.[region];
    if (!wp) continue;
    const seen = new Set<number>();
    const list: Provider[] = [];
    for (const type of ["flatrate", "free", "ads"] as const) {
      for (const p of [...(wp[type] ?? [])].sort((a: any, b: any) => a.display_priority - b.display_priority)) {
        if (seen.has(p.provider_id)) continue;
        seen.add(p.provider_id);
        list.push({ id: p.provider_id, name: p.provider_name, logo_path: p.logo_path ?? null, type });
      }
    }
    if (list.length) providers[region] = list;
    if (wp.link) watch_links[region] = wp.link;
  }
  // „Celý svet“: platformy zo všetkých krajín, najčastejšie prvé (predplatné pred bezplatnými).
  const all = Object.values(providers).flat();
  if (all.length) {
    const count = new Map<number, number>();
    for (const p of all) count.set(p.id, (count.get(p.id) ?? 0) + 1);
    const rank: Record<string, number> = { flatrate: 0, free: 1, ads: 2 };
    const best = new Map<number, Provider>();
    for (const p of all) { const b = best.get(p.id); if (!b || rank[p.type] < rank[b.type]) best.set(p.id, p); }
    providers[GLOBAL] = [...best.values()].sort((a, b) => rank[a.type] - rank[b.type] || count.get(b.id)! - count.get(a.id)!).slice(0, 25);
  }

  const vids: any[] = (d.videos?.results ?? []).filter((v: any) => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser"));
  const bestVid = (l: string) => {
    const own = vids.filter((v) => v.iso_639_1 === l);
    return (own.find((v) => v.type === "Trailer" && v.official) ?? own.find((v) => v.type === "Trailer") ?? own[0])?.key ?? null;
  };
  const enTrailer = bestVid("en") ?? vids[0]?.key ?? null;
  const trailers: TitleRow["trailers"] = {};
  for (const l of langs) { const k = bestVid(l) ?? enTrailer; if (k) trailers[l] = k; }

  const release = (kind === "movie" ? d.release_date : d.first_air_date) || null;
  const creators = kind === "movie"
    ? (d.credits?.crew ?? []).filter((c: any) => c.job === "Director").map((c: any) => c.name)
    : (d.created_by ?? []).map((c: any) => c.name);

  return {
    kind,
    tmdb_id: d.id,
    original_name: (kind === "movie" ? d.original_title : d.original_name) ?? d.title ?? d.name ?? `#${d.id}`,
    original_language: d.original_language ?? null,
    i18n,
    poster_path: d.poster_path ?? null,
    backdrop_path: d.backdrop_path ?? null,
    release_date: release,
    year: release ? Number(release.slice(0, 4)) : null,
    status: d.status ?? null,
    genre_ids: (d.genres ?? []).map((g: any) => g.id),
    seasons: kind === "tv" ? d.number_of_seasons ?? null : null,
    episodes: kind === "tv" ? d.number_of_episodes ?? null : null,
    runtime: kind === "movie" ? d.runtime || null : d.episode_run_time?.[0] || d.last_episode_to_air?.runtime || null,
    creators: [...new Set<string>(creators)].slice(0, 6),
    cast: mapCast(d),
    providers,
    provider_keys: Object.entries(providers).flatMap(([r, list]) => list.map((p) => `${r}:${p.id}`)),
    regions: Object.keys(providers),
    watch_links,
    trailers,
    next_ep: kind === "tv" ? ep(d.next_episode_to_air) : null,
    next_air_date: kind === "tv" ? d.next_episode_to_air?.air_date || null : null,
    last_ep: kind === "tv" ? ep(d.last_episode_to_air) : null,
    popularity: Number(d.popularity ?? 0),
    tmdb_rating: d.vote_count ? Number(d.vote_average) : null,
    tmdb_votes: d.vote_count ?? 0,
    imdb_id: (kind === "movie" ? d.imdb_id : null) || d.external_ids?.imdb_id || null,
    crew: mapCrew(kind, d),
    videos: mapVideos(d, langs),
    collection: kind === "movie" && d.belongs_to_collection?.id ? { id: d.belongs_to_collection.id, name: d.belongs_to_collection.name ?? "" } : null,
    ext_reviews: mapReviews(d),
    recs: (d.recommendations?.results ?? []).map((r: any) => r.id).filter((x: any) => Number.isInteger(x)).slice(0, 20),
  };
}

export type PersonRow = {
  id: number; name: string; slug: string; profile_path: string | null; birthday: string | null; deathday: string | null;
  birthplace: string | null; known_for: string | null; bio: Partial<Record<Lang, string>>; popularity: number;
  credits: { kind: Kind; tmdb_id: number; name: string; character: string | null; year: number | null; poster_path: string | null; popularity: number; job: string; date: string | null }[];
};

export function mapPerson(d: any, langs: Lang[] = LANGS): PersonRow {
  const bio: PersonRow["bio"] = {};
  for (const l of langs) {
    const t = [l, ...ALL_LOCALES[l].fallback, "en"].map((x) => translation(d, x)?.biography).find(Boolean) || d.biography;
    if (t) bio[l] = t;
  }
  const seen = new Set<string>();
  const credits: PersonRow["credits"] = [];
  const CREW = ["Director", "Creator", "Screenplay", "Writer"];
  const crew = (d.combined_credits?.crew ?? []).filter((c: any) => CREW.includes(c.job));
  for (const c of [...(d.combined_credits?.cast ?? []).map((x: any) => ({ ...x, job: "Acting" })), ...crew]) {
    if (c.media_type !== "tv" && c.media_type !== "movie") continue;
    // Talkshow a podobné „vystúpenia ako on sám“ sú šum.
    if (c.job === "Acting" && /^(self|himself|herself|themselves)\b/i.test(c.character ?? "")) continue;
    const key = `${c.media_type}:${c.id}:${c.job === "Acting" ? "a" : "c"}`;
    const date = (c.media_type === "movie" ? c.release_date : c.first_air_date) || null;
    const prev = credits.find((x) => `${x.kind}:${x.tmdb_id}:${x.job === "Acting" ? "a" : "c"}` === key);
    if (prev) { if (c.job !== "Acting" && !prev.character?.includes(c.job)) prev.character = `${prev.character}, ${c.job}`; continue; }
    if (seen.has(key)) continue;
    seen.add(key);
    credits.push({
      kind: c.media_type, tmdb_id: c.id, name: c.media_type === "movie" ? c.title : c.name,
      character: c.job === "Acting" ? c.character || null : c.job, year: date ? Number(date.slice(0, 4)) : null,
      poster_path: c.poster_path ?? null, popularity: Number(c.popularity ?? 0), job: c.job === "Acting" ? "Acting" : "Crew", date,
    });
  }
  credits.sort((a, b) => b.popularity - a.popularity);
  return {
    id: d.id, name: d.name, slug: slugify(d.name ?? String(d.id)), profile_path: d.profile_path ?? null,
    birthday: d.birthday || null, deathday: d.deathday || null, birthplace: d.place_of_birth || null,
    known_for: d.known_for_department || null, bio, popularity: Number(d.popularity ?? 0), credits: credits.slice(0, 120),
  };
}

export type EpisodeRow = {
  episode: number; air_date: string | null; runtime: number | null; names: Record<string, string>; overviews: Record<string, string>;
  still_path: string | null; tmdb_rating: number | null; tmdb_votes: number; directors: string[]; writers: string[];
  guests: { id: number; name: string; character: string | null; profile_path: string | null }[];
};

// TMDB vracia „Episode 3“ / „Epizoda 3“, keď preklad chýba. Taký názov neukladáme.
const GENERIC_NAME = /^(episode|epizóda|epizoda|odcinek|epizód|folge|rész|díl)\s*\d+$/i;

/** Zlúči odpovede jednej sezóny v rôznych jazykoch do riadkov tabuľky `episodes`. Čistá funkcia. */
export function mergeSeason(perLang: { lang: string; episodes: TmdbEpisode[] }[]): EpisodeRow[] {
  const out = new Map<number, EpisodeRow>();
  for (const { lang, episodes } of perLang) {
    for (const e of episodes) {
      let row = out.get(e.episode_number);
      if (!row) {
        row = {
          episode: e.episode_number, air_date: e.air_date || null, runtime: e.runtime ?? null, names: {}, overviews: {},
          still_path: e.still_path ?? null, tmdb_rating: e.vote_count ? Number(e.vote_average) : null, tmdb_votes: e.vote_count ?? 0,
          directors: [...new Set((e.crew ?? []).filter((c) => c.job === "Director").map((c) => c.name))],
          writers: [...new Set((e.crew ?? []).filter((c) => c.job === "Writer" || c.job === "Screenplay" || c.job === "Teleplay").map((c) => c.name))],
          guests: [...(e.guest_stars ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).slice(0, 12)
            .map((g) => ({ id: g.id, name: g.name, character: g.character || null, profile_path: g.profile_path ?? null })),
        };
        out.set(e.episode_number, row);
      }
      if (e.name && !GENERIC_NAME.test(e.name.trim())) row.names[lang] = e.name;
      // TMDB pri chýbajúcom preklade popisu vracia prázdny text.
      if (e.overview?.trim()) row.overviews[lang] = e.overview.trim();
      row.still_path ??= e.still_path ?? null;
    }
  }
  return [...out.values()].sort((a, b) => a.episode - b.episode);
}
