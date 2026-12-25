import { useEffect, useSyncExternalStore } from "react";
import { DEFAULT_LANG, href, isLang, LANGS, type Lang } from "@/lib/locales";
import { fromWire } from "@/lib/wire";
import type { Ctx } from "@/lib/queries";
import type { ShellData } from "@/screens/shell.load";

/**
 * Dátová vrstva natívnej appky. Celý vzhľad a kód je v appke, zo servera chodia len dáta
 * obrazoviek (/api/app/page) a okolia (/api/app/shell). Výsledky držíme v pamäti a hlavné
 * obrazovky aj v úložisku telefónu, takže appka sa otvorí hneď aj bez siete.
 */
export const API = ((import.meta.env.VITE_API as string | undefined) ?? "https://kukatko.renak.eu").replace(/\/$/, "");

// ---------- cookies a zariadenie ----------
export function getCookie(name: string) {
  return document.cookie.split("; ").find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);
}
export const setCookie = (name: string, v: string) => { document.cookie = `${name}=${v}; path=/; max-age=63072000; samesite=lax`; };

/** Jazyk appky: zvolený (cookie), inak jazyk telefónu, inak angličtina. */
export function startLang(): Lang {
  const saved = getCookie("lang");
  if (isLang(saved)) return saved;
  for (const l of navigator.languages ?? [navigator.language]) {
    const c = l.slice(0, 2).toLowerCase();
    if (isLang(c)) return c;
  }
  return (LANGS as string[]).includes("en") ? "en" : DEFAULT_LANG;
}

/** Tá istá obrazovka v jazyku appky (odkaz od niekoho s iným jazykom, návrat späť po zmene jazyka). */
export function inAppLang(pathname: string) {
  const seg = pathname.split("/")[1] ?? "";
  return href(startLang(), isLang(seg) ? pathname.slice(seg.length + 1) || "/" : pathname);
}

/** Cookies pre server. Jazyk prevzatý z telefónu v cookie nie je, server ho však potrebuje (názvy, upozornenia, pozvánky). */
const appCookies = () => (isLang(getCookie("lang")) ? document.cookie : `${document.cookie}; lang=${startLang()}`);

/** Id zariadenia: vytvorí ho appka sama a drží ho v cookie aj v úložisku (záloha). */
export function ensureDevice() {
  let id = getCookie("kid");
  if (!id) {
    try { id = localStorage.getItem("kid") ?? undefined; } catch {}
    id ||= crypto.randomUUID();
    setCookie("kid", id);
  }
  try { localStorage.setItem("kid", id); } catch {}
  if (!getCookie("app")) setCookie("app", "1");
}

/** Prepne appku na iné zariadenie (účet). */
export function setDevice(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  setCookie("kid", id);
  try { localStorage.setItem("kid", id); } catch {}
}

/**
 * Všetky požiadavky na /api/… idú na server Seeno a nesú cookies appky v hlavičke
 * (komponenty z webu volajú fetch("/api/…") relatívne).
 */
export function patchFetch() {
  const orig = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const raw = input instanceof Request ? input.url : String(input);
    const url = new URL(raw, location.href);
    if (url.origin === location.origin && url.pathname.startsWith("/api/")) {
      const target = API + url.pathname + url.search;
      const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
      headers.set("x-app-cookies", appCookies());
      const p = input instanceof Request
        ? orig(new Request(target, { method: input.method, headers, body: input.body, ...init, ...({ duplex: "half" } as object) }))
        : orig(target, { ...init, headers });
      // Server zmenil zariadenie (prihlásenie, odhlásenie, prenos): appka si nové id uloží sama.
      return p.then((r) => { const kid = r.headers.get("x-app-kid"); if (kid) setDevice(kid); return r; });
    }
    return orig(input, init);
  };
}

// ---------- dáta obrazoviek ----------
export type PageRes = { status: number; screen: string; ctx?: Ctx; data?: unknown; redirect?: string };
type Entry = { at: number; p: Promise<PageRes>; res?: PageRes; err?: unknown };

const FRESH_MS = 60_000;
const cache = new Map<string, Entry>();
const subs = new Set<() => void>();
let version = 0;
const emit = () => { version++; subs.forEach((f) => f()); };

/** Obrazovky, ktoré si appka pamätá aj po zatvorení (karty spodného menu). */
const PERSIST = /^(?:\/[a-z]{2})?\/(?:catalog|charts|watchlist|profile)?$/;
const KEY = "seeno:page:";

function persist(path: string, text: string) {
  if (!PERSIST.test(path.split("?")[0])) return;
  try { localStorage.setItem(KEY + path, JSON.stringify({ at: Date.now(), text })); } catch {}
}

/** Pri štarte: obrazovky uložené z minula sú hneď k dispozícii (a hneď sa obnovia zo siete). */
export function hydrate() {
  lastRegion = getCookie("region");
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (!k.startsWith(KEY)) continue;
      const { text } = JSON.parse(localStorage.getItem(k)!);
      const res = fromWire<PageRes>(text);
      cache.set(k.slice(KEY.length), { at: 0, p: Promise.resolve(res), res });
    }
  } catch {}
}

export function loadPage(path: string, force = false): Promise<PageRes> {
  const e = cache.get(path);
  if (e && !force && (e.at === -1 || Date.now() - e.at < FRESH_MS)) return e.p;
  const p = fetch(`/api/app/page?path=${encodeURIComponent(path)}`)
    .then(async (r) => {
      const text = await r.text();
      const res = { ...fromWire<Omit<PageRes, "status">>(text), status: r.status } as PageRes;
      if (r.ok) persist(path, text);
      return res;
    });
  // Kým beží nová požiadavka, ukazujeme staré dáta (ak sú).
  const entry: Entry = { at: -1, p, res: e?.res };
  cache.set(path, entry);
  p.then((res) => { entry.res = res; entry.err = undefined; entry.at = Date.now(); emit(); },
    (err) => { entry.err = err; entry.at = Date.now(); emit(); });
  return p;
}

export const prefetchPage = (path: string) => { void loadPage(path).catch(() => {}); };

/** Po zmene nastavení alebo akcii (sledovanie, pozreté…): všetko je zastarané, obnovíme. */
let lastRegion: string | undefined;
export function refreshAll() {
  // Iná krajina = všetky uložené obrazovky patria k starej krajine: zahodíme ich,
  // obrazovky ukážu načítavanie namiesto starých dát.
  const region = getCookie("region");
  if (region !== lastRegion) {
    lastRegion = region;
    cache.clear();
    try { Object.keys(localStorage).filter((k) => k.startsWith(KEY)).forEach((k) => localStorage.removeItem(k)); } catch {}
  }
  for (const e of cache.values()) if (e.at !== -1) e.at = 0;
  shellAt = 0;
  emit();
}

/** Dáta obrazovky pre React: hneď z cache, na pozadí obnoví, ak sú staršie ako minúta. */
export function useScreen(path: string) {
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => version);
  const e = cache.get(path);
  useEffect(() => {
    if (!e || (e.at !== -1 && Date.now() - e.at >= FRESH_MS)) void loadPage(path).catch(() => {});
  });
  return { res: e?.res, loading: !e?.res && !e?.err, error: !e?.res ? e?.err : undefined };
}

// ---------- okolie obrazoviek (hlavička, menu, sprievodca) ----------
let shell: ShellData | null = null;
let shellAt = 0;
let shellP: Promise<void> | null = null;
let shellBusy = false;
export function loadShell(lang: string) {
  if (shellP && (shellBusy || Date.now() - shellAt < FRESH_MS)) return shellP;
  shellBusy = true;
  shellP = fetch(`/api/app/shell?lang=${lang}`).then(async (r) => {
    if (!r.ok) return;
    const text = await r.text();
    shell = fromWire<ShellData>(text);
    try { localStorage.setItem("seeno:shell", text); } catch {}
  }).catch(() => {}).finally(() => { shellBusy = false; shellAt = Date.now(); emit(); });
  return shellP;
}
/** Po zmene jazyka: okolie (krajina, menu, sprievodca) sa načíta znova. */
export const refreshShell = () => { shellAt = 0; shellP = null; };
export function useShell(lang: string) {
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => version);
  if (!shell) {
    try { const t = localStorage.getItem("seeno:shell"); if (t) shell = fromWire<ShellData>(t); } catch {}
  }
  useEffect(() => { if (Date.now() - shellAt >= FRESH_MS) void loadShell(lang); });
  return shell;
}
