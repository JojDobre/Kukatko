import type { Dict } from "@/lib/i18n";
import type { Lang } from "@/lib/locales";
import type { Ctx } from "@/lib/queries";

/**
 * Obrazovka = loader (server: načíta dáta) + view (vzhľad).
 * View nesmie siahať na databázu ani cookies: rovnaký kód vykresľuje web (server)
 * aj natívna appka (v telefóne, dáta dostane z /api/app/page).
 */
export type ScreenBase = { lang: Lang; d: Dict; ctx: Ctx; h: (p: string) => string };
export type ScreenProps<T> = ScreenBase & { data: T };
/** Parametre adresy: z cesty (slug…) a z query (?sort=…). */
export type RouteParams = Record<string, string>;
export type SearchParams = Record<string, string | undefined>;
