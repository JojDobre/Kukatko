import { notFound } from "next/navigation";
import { dict } from "./i18n";
import { href, isLang, type Lang } from "./locales";
import { userRegion } from "./prefs";
import type { Ctx } from "./queries";

export type LangParams = Promise<{ lang: string }>;

/** Spoločné veci pre stránku v danom jazyku. Neznámy jazyk = 404. */
export async function page(params: Promise<{ lang: string }>) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const ctx: Ctx = { lang, region: await userRegion(lang) };
  return { lang, d: dict(lang), ctx, h: (p: string) => href(lang, p) };
}

export { titleHref, personHref } from "./links";
