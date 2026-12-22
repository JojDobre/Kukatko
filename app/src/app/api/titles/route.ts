import { cookies } from "next/headers";
import { handler } from "@/lib/api";
import { DEFAULT_LANG, isLang } from "@/lib/locales";
import { userRegion } from "@/lib/prefs";
import { search } from "@/lib/queries";
import { addMissingFromTmdb } from "@/lib/searchmore";

/** Rýchle hľadanie titulov (pridávanie do playlistu): GET /api/titles?q=… */
export const GET = (req: Request) => handler(async () => {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return { rows: [] };
  const l = (await cookies()).get("lang")?.value;
  const lang = isLang(l) ? l : DEFAULT_LANG;
  const find = async () => search({ lang, region: await userRegion(lang) }, q, 12);
  let rows = await find();
  if (rows.length < 3 && q.length >= 3 && await addMissingFromTmdb(q, lang).catch(() => 0)) rows = await find();
  return { rows: rows.map((t) => ({ id: t.id, kind: t.kind, name: t.name, year: t.year, poster_path: t.poster_path })) };
}, { limit: [120, 60] })(req);
