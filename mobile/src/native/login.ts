import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { refreshAll, setCookie, setDevice } from "../data";
import { go } from "./nav";

/**
 * Prihlásenie Googlom: Google nedovoľuje prihlásenie vo WebView, preto ide cez prehliadač
 * (Custom Tab). Server sa po prihlásení vráti adresou seeno://login?code=…, appka kód
 * vymení za zariadenie s účtom.
 */
async function start(next: string) {
  const r = await fetch("/api/auth/app", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ start: true, next }) }).catch(() => null);
  const j = r?.ok ? await r.json().catch(() => null) : null;
  if (j?.url) await Browser.open({ url: j.url });
  else go(`${next}${next.includes("?") ? "&" : "?"}login=error`);
}

async function finish(url: URL) {
  await Browser.close().catch(() => {});
  const next = url.searchParams.get("next") || "/profile";
  const code = url.searchParams.get("code");
  let ok = false;
  if (url.searchParams.get("status") === "ok" && code) {
    const r = await fetch("/api/auth/app", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) }).catch(() => null);
    const j = r?.ok ? await r.json().catch(() => null) : null;
    if (j?.kid) {
      setDevice(j.kid);
      if (j.bid) setCookie("bid", j.bid);
      // Platformy a krajina z účtu (účet má prednosť).
      const prefs = j.prefs as { plats?: Record<string, string>; region?: string | null } | undefined;
      for (const [r, v] of Object.entries(prefs?.plats ?? {})) setCookie(`plats_${r}`, v);
      if (prefs?.region) setCookie("region", prefs.region);
      ok = true;
    }
  }
  refreshAll();
  go(`${next}${next.includes("?") ? "&" : "?"}login=${ok ? "ok" : "error"}`);
}

export function initLogin() {
  document.addEventListener("click", (e) => {
    const a = (e.target as Element | null)?.closest?.("a");
    const h = a?.getAttribute("href");
    if (!h || !h.startsWith("/api/auth/google")) return;
    e.preventDefault();
    e.stopPropagation();
    void start(new URL(h, location.href).searchParams.get("next") ?? "/profile");
  }, true);
  if (!Capacitor.isNativePlatform()) return;
  void CapApp.addListener("appUrlOpen", ({ url }) => {
    const u = new URL(url);
    if (u.protocol === "seeno:") { if (u.host === "login" || u.pathname.replace(/^\/+/, "") === "login") void finish(u); return; }
    // Odkaz na web Seeno (zdieľaný seriál, upozornenie z e-mailu…): otvoríme tú istú obrazovku v appke.
    // /api/… a /out/… nie sú obrazovky (napr. návrat z Google) – tie patria prehliadaču.
    if (u.protocol === "https:") {
      if (/^\/(api|out)\//.test(u.pathname)) void Browser.open({ url: u.href });
      else go(u.pathname + u.search + u.hash);
    }
  });
}
