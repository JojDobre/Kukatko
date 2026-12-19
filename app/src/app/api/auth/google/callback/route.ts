import { NextResponse, type NextRequest } from "next/server";
import { authFinish } from "@/lib/google";
import { loginWithGoogle } from "@/lib/account";
import { DEVICE_COOKIE, ensureDevice, isUuid } from "@/lib/device";
import { deviceCookie, devicePrefs } from "@/lib/merge";
import { SITE_URL } from "@/lib/site";
import { APP_RETURN, appLoginDevice, appLoginDone } from "@/lib/applogin";

export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Návrat do natívnej appky. Niektoré prehliadače neotvoria vlastnú schému (seeno://) z presmerovania,
 * preto malá stránka: skúsi ju hneď a ponúkne aj tlačidlo (Android intent:// so záložným balíkom).
 */
const CONTINUE: Record<string, string> = { sk: "Pokračovať do appky", cs: "Pokračovat do aplikace", en: "Continue to the app", pl: "Przejdź do aplikacji", hu: "Tovább az alkalmazásba", de: "Weiter zur App" };

function backToApp(rest: string, ok: boolean, next: string) {
  const lang = /^\/([a-z]{2})(\/|$)/.exec(next)?.[1] ?? "sk";
  const url = `${APP_RETURN}://${rest}`;
  const intent = `intent://${rest}#Intent;scheme=${APP_RETURN};package=${process.env.TWA_PACKAGE || "dobree.seeno"};end`;
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Seeno</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px system-ui,sans-serif;background:#FF5A1F;color:#fff;text-align:center}
a{display:inline-block;margin-top:18px;padding:14px 26px;border-radius:999px;background:#fff;color:#FF5A1F;font-weight:700;text-decoration:none}</style></head>
<body><main><h1>Seeno ${ok ? "✓" : "✕"}</h1><a id="go" href="${esc(intent)}">${CONTINUE[lang] ?? CONTINUE.en}</a></main>
<script>location.replace(${JSON.stringify(url)});setTimeout(function(){location.href=${JSON.stringify(intent)}},700)</script></body></html>`;
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

/** Návrat z Google: overí state, prihlási (zlúči údaje) a vráti užívateľa späť do profilu. */
export async function GET(req: NextRequest) {
  let next = "/profile";
  let app = false;
  const back = (status: "ok" | "error", code?: string) => {
    // Prihlásenie z natívnej appky: späť do appky (tá si kód vymení za svoje zariadenie).
    if (app) return backToApp(`login?status=${status}${code ? `&code=${code}` : ""}&next=${encodeURIComponent(next)}`, status === "ok", next);
    const u = new URL(next, SITE_URL);
    u.searchParams.set("login", status);
    return NextResponse.redirect(u);
  };
  try {
    const saved = JSON.parse(req.cookies.get("gauth")?.value ?? "null") as { state: string; verifier: string; next: string; app?: string | null } | null;
    if (saved?.next) next = saved.next;
    app = !!saved?.app;
    const sp = req.nextUrl.searchParams;
    const code = sp.get("code");
    if (!saved || !code || sp.get("state") !== saved.state) return back("error");
    const user = await authFinish(code, saved.verifier);
    if (saved.app) {
      const appDev = appLoginDevice(saved.app);
      if (!appDev) return back("error");
      const bid = crypto.randomUUID();
      const target = await loginWithGoogle(user, appDev, bid);
      const res = back("ok", appLoginDone(appDev, target, bid));
      res.cookies.delete({ name: "gauth", path: "/api/auth" });
      return res;
    }
    const dev = await ensureDevice();
    const bidOld = req.cookies.get("bid")?.value;
    const bid = isUuid(bidOld) ? bidOld : crypto.randomUUID();
    const target = await loginWithGoogle(user, dev, bid);
    const res = back("ok");
    const secure = SITE_URL.startsWith("https");
    // Platformy a krajina z účtu (účet má prednosť pred tým, čo bolo v prehliadači pred prihlásením).
    const prefs = await devicePrefs(target);
    const keep = { path: "/", maxAge: 31536000, sameSite: "lax" as const, secure };
    for (const [r, v] of Object.entries(prefs.plats)) res.cookies.set(`plats_${r}`, v, keep);
    if (prefs.region) res.cookies.set("region", prefs.region, keep);
    res.cookies.set(DEVICE_COOKIE, target, deviceCookie(secure));
    res.cookies.set("bid", bid, deviceCookie(secure));
    res.cookies.delete({ name: "gauth", path: "/api/auth" });
    return res;
  } catch (e) {
    console.error("Prihlásenie cez Google zlyhalo", e);
    return back("error");
  }
}
