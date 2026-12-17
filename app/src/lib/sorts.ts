/** Poradie katalógu: zdieľané medzi serverom a appkou (bez DB). */
export const SORTS = {
  score: "t.score DESC NULLS LAST, t.popularity DESC",
  popular: "t.popularity DESC",
  imdb: "t.imdb_rating DESC NULLS LAST, t.imdb_votes DESC NULLS LAST",
  tmdb: "(CASE WHEN t.tmdb_votes >= 20 THEN t.tmdb_rating END) DESC NULLS LAST, t.tmdb_votes DESC",
  rt: "t.rt_rating DESC NULLS LAST, t.popularity DESC",
  users: "(CASE WHEN t.user_count >= 5 THEN t.user_avg END) DESC NULLS LAST, t.user_count DESC",
  next: "t.next_air_date ASC NULLS LAST, t.popularity DESC",
  new: "t.release_date DESC NULLS LAST",
} as const;
export type SortKey = keyof typeof SORTS;
export const isSort = (s: unknown): s is SortKey => typeof s === "string" && s in SORTS;
