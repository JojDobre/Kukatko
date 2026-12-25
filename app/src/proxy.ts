import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LANG, LANGS, isLang } from "./lib/locales";

const KID = "kid";
/** Pôvod natívnej appky (Capacitor) a lokálny vývoj appky. */
const APP_ORIGIN = /^(?:https?|capacitor):\/\/localhost(?::\d+)?$/;
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|preview/i;

/** Z hlavičky Accept-Language vyberie prvý zapnutý jazyk. */
function preferred(header: string | null) {
  if (!header) return null;
  for (const part of header.split(",")) {
    const code = part.split(";")[0].trim().slice(0, 2).toLowerCase();
    if (isLang(code)) return code;
  }
  return null;
}

/**
 * 1) Každé zariadenie dostane náhodné id v cookie (bez registrácie).
 * 2) Jazyk: predvolený jazyk nemá v adrese predponu (/katalog), ostatné áno (/cs/catalog).
 */
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  // Po vnútornom prepísaní (/catalog → /sk/catalog) už nič nemeníme.
  if (req.headers.get("x-kuk-rw") === "1") return NextResponse.next();
  const headers = new Headers(req.headers);

  // Natívna appka volá API z iného pôvodu (https://localhost). Svoje cookies (zariadenie, jazyk,
  // krajina, platformy) posiela v hlavičke x-app-cookies, lebo prehliadač cookies inej domény neposiela.
  const origin = req.headers.get("origin");
  // Web spustený lokálne má tiež pôvod localhost, ale rovnaký ako server: to appka nie je.
  const app = !!origin && APP_ORIGIN.test(origin) && new URL(origin).host !== req.headers.get("host") && pathname.startsWith("/api/");
  if (app) {
    const cors = (res: NextResponse) => {
      res.headers.set("Access-Control-Allow-Origin", origin!);
      res.headers.set("Access-Control-Expose-Headers", "x-app-kid");
      res.headers.set("Vary", "Origin");
      return res;
    };
    if (req.method === "OPTIONS") {
      const res = new NextResponse(null, { status: 204 });
      res.headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
      res.headers.set("Access-Control-Allow-Headers", "content-type, x-app-cookies");
      res.headers.set("Access-Control-Max-Age", "86400");
      return cors(res);
    }
    // Staršie verzie appky neposlali jazyk, ktorý prevzali z telefónu: doplníme ho rovnako, ako ho určuje appka.
    let jar = req.headers.get("x-app-cookies") ?? "";
    if (!isLang(/(?:^|;\s*)lang=([^;]*)/.exec(jar)?.[1])) {
      jar = [jar, `lang=${preferred(req.headers.get("accept-language")) ?? (isLang("en") ? "en" : DEFAULT_LANG)}`].filter(Boolean).join("; ");
    }
    headers.set("cookie", jar);
    headers.set("x-app", "1");
    return cors(NextResponse.next({ request: { headers } }));
  }
  let newKid: string | null = null;
  if (!req.cookies.get(KID)) {
    newKid = crypto.randomUUID();
    headers.set("cookie", [req.headers.get("cookie"), `${KID}=${newKid}`].filter(Boolean).join("; "));
  }

  const finish = (res: NextResponse, lang?: string) => {
    if (newKid) res.cookies.set(KID, newKid, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 * 2, secure: req.nextUrl.protocol === "https:" });
    // Android appka otvára úvodnú stránku s ?zdroj=app. Zapamätáme si to (kvôli pravidlám Google Play).
    if (req.nextUrl.searchParams.get("zdroj") === "app" || req.headers.get("referer")?.startsWith("android-app://")) {
      res.cookies.set("app", "1", { sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 * 2 });
    }
    if (lang && req.cookies.get("lang")?.value !== lang) res.cookies.set("lang", lang, { sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
    return res;
  };

  if (pathname.startsWith("/api/") || pathname.startsWith("/out/") || pathname.startsWith("/admin")) {
    return finish(NextResponse.next({ request: { headers } }));
  }

  const first = pathname.split("/")[1];
  if (isLang(first)) {
    if (first === DEFAULT_LANG) {
      const url = req.nextUrl.clone();
      url.pathname = pathname.slice(first.length + 1) || "/";
      return finish(NextResponse.redirect(url, 308));
    }
    return finish(NextResponse.next({ request: { headers } }), first);
  }

  // Úvodná stránka (aj štart appky): jazyk, ktorý si užívateľ zvolil (cookie), inak podľa zariadenia.
  // Keď zariadenie nemá žiadny z našich jazykov, dostane angličtinu (nie predvolenú slovenčinu).
  if (pathname === "/" && LANGS.length > 1 && !BOT.test(req.headers.get("user-agent") ?? "")) {
    const saved = req.cookies.get("lang")?.value;
    const want = isLang(saved) ? saved : preferred(req.headers.get("accept-language")) ?? (isLang("en") ? "en" : null);
    if (want && want !== DEFAULT_LANG) {
      return finish(NextResponse.redirect(new URL(`/${want}${search}`, req.url), 307), want);
    }
  }

  const url = req.nextUrl.clone();
  url.pathname = `/${DEFAULT_LANG}${pathname === "/" ? "" : pathname}`;
  headers.set("x-kuk-rw", "1");
  return finish(NextResponse.rewrite(url, { request: { headers } }), DEFAULT_LANG);
}

export const config = {
  matcher: ["/((?!_next/|icons/|sw.js|offline.html|manifest.webmanifest|robots.txt|ads.txt|app-ads.txt|sitemap|\\.well-known/|favicon|icon.png).*)"],
};
