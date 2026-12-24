/**
 * Vážené hodnotenie (ako IMDb Top 250): kým má titul málo hlasov, jeho skóre sa priťahuje
 * k priemeru 65 %. Inak by 96 % od 60 ľudí predbehlo Breaking Bad s 15 000 hlasmi.
 * Hlasy = viac z TMDB a IMDb/10 (IMDb má rádovo viac hlasujúcich).
 */
const VOTES = "greatest(coalesce(t.tmdb_votes, 0), coalesce(t.imdb_votes, 0) / 10)";
export const WEIGHTED_SCORE = `((${VOTES} * t.score + 300 * 65)::real / (${VOTES} + 300))`;

/** Poradie katalógu: zdieľané medzi serverom a appkou (bez DB). */
export const SORTS = {
  score: `${WEIGHTED_SCORE} DESC NULLS LAST, t.popularity DESC`,
  popular: "t.popularity DESC",
  imdb: "t.imdb_rating DESC NULLS LAST, t.imdb_votes DESC NULLS LAST",
  tmdb: "(CASE WHEN t.tmdb_votes >= 20 THEN t.tmdb_rating END) DESC NULLS LAST, t.tmdb_votes DESC",
  rt: "t.rt_rating DESC NULLS LAST, t.popularity DESC",
  users: "(CASE WHEN t.user_count >= 5 THEN t.user_avg END) DESC NULLS LAST, t.user_count DESC",
  next: "t.next_air_date ASC NULLS LAST, t.popularity DESC",
  new: "t.release_date DESC NULLS LAST, t.popularity DESC, t.id",
} as const;
export type SortKey = keyof typeof SORTS;
export const isSort = (s: unknown): s is SortKey => typeof s === "string" && s in SORTS;
