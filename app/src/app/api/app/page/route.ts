import { DEFAULT_LANG, isLang } from "@/lib/locales";
import { page } from "@/lib/page";
import { toWire } from "@/lib/wire";
import { matchScreen } from "@/screens/server";

export const dynamic = "force-dynamic";

/**
 * Dáta obrazovky pre natívnu appku: GET /api/app/page?path=/en/catalog?sort=new
 * Odpoveď: { screen, ctx, data } (dátumy a množiny cez lib/wire), 404 pre neznámu stránku.
 */
export async function GET(req: Request) {
  const path = new URL(req.url).searchParams.get("path") ?? "/";
  const url = new URL(path, "http://app");
  const seg = url.pathname.split("/")[1];
  const lang = isLang(seg) && seg !== DEFAULT_LANG ? seg : DEFAULT_LANG;
  const bare = lang === DEFAULT_LANG ? url.pathname : url.pathname.slice(lang.length + 1) || "/";
  const hit = matchScreen(bare.replace(/\/+$/, "") || "/");
  const json = (body: unknown, status = 200) =>
    new Response(toWire(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  if (!hit) return json({ screen: "notfound" }, 404);
  const pc = await page(Promise.resolve({ lang }));
  const sp = Object.fromEntries(url.searchParams);
  try {
    const data = await hit.load(pc, hit.params, sp);
    return json({ screen: hit.screen, ctx: pc.ctx, data });
  } catch (e) {
    const digest = String((e as { digest?: string })?.digest ?? "");
    if (digest.startsWith("NEXT_HTTP_ERROR_FALLBACK;404")) return json({ screen: "notfound" }, 404);
    if (digest.startsWith("NEXT_REDIRECT")) return json({ redirect: digest.split(";")[2] }, 200);
    throw e;
  }
}
