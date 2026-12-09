import { sql } from "./db";
import type { Lang } from "./locales";

export const PLACEMENTS = ["tile", "sheet", "poster"] as const;
export type Placement = (typeof PLACEMENTS)[number];
export const isPlacement = (x: unknown): x is Placement => PLACEMENTS.includes(x as Placement);

export type Promo = {
  id: number; headline: string; body: string | null; image_url: string | null;
  poster_path: string | null; backdrop_path: string | null; title_id: number | null;
};

/** Jeden aktívny odporúčaný (predaný) box pre jazyk a miesto. Započíta zobrazenie. */
export async function activePromo(lang: Lang, placement: Placement = "tile"): Promise<Promo | null> {
  const [p] = await sql<Promo[]>`
    SELECT p.id, p.headline, p.body, p.image_url, p.title_id, t.poster_path, t.backdrop_path
    FROM promos p LEFT JOIN titles t ON t.id = p.title_id
    WHERE p.active AND p.placement = ${placement} AND current_date BETWEEN p.starts_at AND p.ends_at
      AND (cardinality(p.langs) = 0 OR ${lang} = ANY(p.langs))
    ORDER BY random() LIMIT 1`.catch(() => []);
  if (p) sql`UPDATE promos SET impressions = impressions + 1 WHERE id = ${p.id}`.catch(() => {});
  return p ?? null;
}
