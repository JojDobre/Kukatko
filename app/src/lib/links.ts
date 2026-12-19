import { href, type Lang } from "./locales";
import type { Kind } from "./tmdb";

/** Odkazy na detail titulu a osoby (bez serverových závislostí, používa ich web aj appka). */
export const titleHref = (lang: Lang, t: { kind: Kind; tmdb_id: number; slug: string }) => href(lang, `/${t.kind}/${t.tmdb_id}-${t.slug}`);
export const personHref = (lang: Lang, p: { id: number; slug?: string | null; name?: string }) =>
  href(lang, `/person/${p.id}${p.slug ? `-${p.slug}` : ""}`);
