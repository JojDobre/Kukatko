import { DEFAULT_LANG, isLang } from "@/lib/locales";
import { toWire } from "@/lib/wire";
import { loadShell } from "@/screens/shell.load";

export const dynamic = "force-dynamic";

/** Údaje okolo obrazoviek pre natívnu appku (odznak, prémium, TV, sprievodca). */
export async function GET(req: Request) {
  const l = new URL(req.url).searchParams.get("lang");
  const lang = isLang(l) ? l : DEFAULT_LANG;
  return new Response(toWire(await loadShell(lang)), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
