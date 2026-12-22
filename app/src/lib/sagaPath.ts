/** Adresa série (bez serverových závislostí): svet = kľúč, kolekcia z TMDB = číslo a názov. */
export const sagaPath = (s: { id: string; world: boolean; slug: string }) => `/saga/${s.world ? s.id : `${s.id}-${s.slug}`}`;
