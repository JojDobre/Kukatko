import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import { SplashScreen } from "@capacitor/splash-screen";
import { Browser } from "@capacitor/browser";
import { DEFAULT_LANG, href, isLang, LANGS, type Lang } from "@/lib/locales";
import { API, getCookie, loadPage, loadShell } from "../data";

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

/**
 * Natívne veci pri štarte: správny jazyk, úvodná obrazovka drží, kým sa stiahnu hlavné karty,
 * tlačidlo Späť, externé odkazy v prehliadači.
 */
export function startNative() {
  const lang = startLang();
  if (location.pathname === "/" && lang !== DEFAULT_LANG) history.replaceState(null, "", href(lang, "/"));

  const tabs = ["/", "/catalog", "/charts", "/watchlist", "/profile"].map((p) => href(lang, p));
  const ready = Promise.allSettled([...tabs.map((p) => loadPage(p)), loadShell(lang)]);
  const hide = () => { if (Capacitor.isNativePlatform()) void SplashScreen.hide({ fadeOutDuration: 250 }); };
  void Promise.race([ready, new Promise((r) => setTimeout(r, 6000))]).then(hide);

  // Odkazy von (platformy, TMDB…) a presmerovania /out/… otvoríme v prehliadači.
  document.addEventListener("click", (e) => {
    const a = (e.target as Element | null)?.closest?.("a");
    if (!a || !a.getAttribute("href")) return;
    const url = new URL(a.getAttribute("href")!, location.href);
    const out = url.origin === location.origin && url.pathname.startsWith("/out/");
    if (url.origin !== location.origin || out) {
      e.preventDefault();
      const target = out ? API + url.pathname + url.search : url.href;
      if (Capacitor.isNativePlatform()) void Browser.open({ url: target });
      else window.open(target, "_blank", "noopener");
    }
  }, true);

  if (!Capacitor.isNativePlatform()) return;
  void CapApp.addListener("backButton", ({ canGoBack }) => {
    if (canGoBack) history.back();
    else void CapApp.minimizeApp();
  });
}
