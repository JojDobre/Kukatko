import { NextResponse } from "next/server";
import { bad, handler } from "@/lib/api";
import { googleLoginEnabled } from "@/lib/google";
import { appLoginClaim, appLoginStart } from "@/lib/applogin";
import { SITE_URL } from "@/lib/site";
import { devicePrefs } from "@/lib/merge";

export const dynamic = "force-dynamic";

/**
 * Natívna appka: {start: true} → adresa prihlásenia pre prehliadač,
 * {code} → id zariadenia s účtom (appka si ho uloží ako svoje).
 */
export const POST = handler(async (dev, b) => {
  if (!googleLoginEnabled()) return bad("disabled");
  if (b?.start) {
    const next = typeof b.next === "string" && b.next.startsWith("/") && !b.next.startsWith("//") ? b.next.slice(0, 200) : "/profile";
    return { url: `${SITE_URL}/api/auth/google?app=${appLoginStart(dev)}&next=${encodeURIComponent(next)}` };
  }
  const r = appLoginClaim(String(b?.code ?? ""), dev);
  if (!r) return bad("code");
  // Platformy a krajina účtu: appka si doplní tie, ktoré ešte nemá.
  const res = NextResponse.json({ ok: true, ...r, prefs: await devicePrefs(r.kid) });
  res.headers.set("x-app-kid", r.kid);
  return res;
}, { limit: [20, 60] });
