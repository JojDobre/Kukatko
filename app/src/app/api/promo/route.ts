import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { deviceId, isPremium } from "@/lib/device";
import { isLang } from "@/lib/locales";
import { activePromo } from "@/lib/promo";
import { img } from "@/lib/format";
import { allow, clientIp } from "@/lib/ratelimit";

/** Panel „Odporúčané“ medzi stránkami (variant E). Prémioví ho nedostanú. */
export async function GET(req: Request) {
  const none = NextResponse.json({ promo: null }, { headers: { "Cache-Control": "no-store" } });
  if (!allow(`promo:${clientIp(await headers())}`, 20, 600)) return none;
  const lang = new URL(req.url).searchParams.get("lang");
  if (!isLang(lang) || (await isPremium(await deviceId()))) return none;
  const p = await activePromo(lang, "sheet");
  if (!p) return none;
  const pic = p.image_url ?? img(p.backdrop_path, "w780") ?? img(p.poster_path, "w342");
  return NextResponse.json({ promo: { id: p.id, headline: p.headline, body: p.body, image: pic } }, { headers: { "Cache-Control": "no-store" } });
}
