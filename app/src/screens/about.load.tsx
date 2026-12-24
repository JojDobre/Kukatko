import type { RouteParams, ScreenBase, SearchParams } from "./types";

/** Dátum, od ktorého platia podmienky a zásady (pri zmene textov ho posuň). */
const EFFECTIVE = "2026-12-24";

export async function loadAbout({ lang, d, ctx, h }: ScreenBase, params: RouteParams, sp: SearchParams) {
  
  const a = d.about;
  const contact = process.env.CONTACT_EMAIL;
  const operator = process.env.OPERATOR_NAME;
  const date = new Date(EFFECTIVE).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" });
  return { a, contact, operator, date };
}
export type AboutData = Awaited<ReturnType<typeof loadAbout>>;
