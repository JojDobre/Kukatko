import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import { SplashScreen } from "@capacitor/splash-screen";
import { Browser } from "@capacitor/browser";
import { href } from "@/lib/locales";
import { API, inAppLang, loadPage, loadShell, startLang } from "../data";

/**
 * Natívne veci pri štarte: správny jazyk, úvodná obrazovka drží, kým sa stiahnu hlavné karty,
 * tlačidlo Späť, externé odkazy v prehliadači.
 */
export function startNative() {
  const lang = startLang();
  // Ešte pred vykreslením: router v prvom kroku presmerovanie nezachytí.
  const want = inAppLang(location.pathname);
  if (want !== location.pathname) history.replaceState(history.state, "", want + location.search + location.hash);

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
