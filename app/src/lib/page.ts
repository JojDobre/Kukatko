import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { dict } from "./i18n";
import { href, isLang, type Lang } from "./locales";
import { userRegion } from "./prefs";
import type { Ctx } from "./queries";

declare global {
  // eslint-disable-next-line no-var
  var __seenoSeen: Map<string, number> | undefined;
}
/** Zapamätá si, aké dvojice jazyk + krajina ľudia používajú (napr. angličtina na Slovensku), nech ich zahriatie udržiava rýchle. */
function remember(c: Ctx) {
  const m = (globalThis.__seenoSeen ??= new Map());
  const k = `${c.lang}:${c.region}`;
  m.delete(k); m.set(k, Date.now());
  if (m.size > 40) m.delete(m.keys().next().value!);
}

export type LangParams = Promise<{ lang: string }>;

/** Spoločné veci pre stránku v danom jazyku. Neznámy jazyk = 404. */
export async function page(params: Promise<{ lang: string }>) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const ctx: Ctx = { lang, region: await userRegion(lang) };
  if (!(await headers()).has("x-warmup")) remember(ctx);
  return { lang, d: dict(lang), ctx, h: (p: string) => href(lang, p) };
}

export { titleHref, personHref } from "./links";
