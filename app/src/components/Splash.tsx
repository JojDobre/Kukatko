"use client";
import { useRouter } from "next/navigation";
import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import { useEffect } from "react";
import { useI18n } from "./I18n";

/**
 * Úvodná obrazovka nainštalovanej appky. Zmizne, až keď sú načítané písma a celé hlavné
 * stránky (karty spodného menu), takže potom je každé ťuknutie na kartu okamžité.
 * Či sa má zobraziť, rozhodne už skript v <head> (trieda html.splash), aby nezablikala.
 */
export function SplashGate() {
  const router = useRouter();
  const { href } = useI18n();
  useEffect(() => {
    const root = document.documentElement;
    if (!root.classList.contains("splash")) return;
    const pages = ["/", "/catalog", "/charts", "/watchlist", "/profile"].map((p) => href(p));
    const ready = prefetchAll(pages.filter((p) => p !== location.pathname),
      () => pages.forEach((p) => router.prefetch(p, { kind: PrefetchKind.FULL })));
    const loaded = new Promise<void>((r) => (document.readyState === "complete" ? r() : addEventListener("load", () => r(), { once: true })));
    const fonts = document.fonts?.ready ?? Promise.resolve();
    const min = new Promise((r) => setTimeout(r, 600));
    // Pri pomalom pripojení appku po čase pustíme aj bez všetkých stránok.
    const max = new Promise((r) => setTimeout(r, 7000));
    let done = false;
    Promise.race([Promise.all([loaded, fonts, min, ready]), max]).then(() => {
      if (done) return;
      done = true;
      const el = document.getElementById("splash");
      el?.classList.add("out");
      setTimeout(() => root.classList.remove("splash"), 400);
    });
    return () => { done = true; };
  }, [router, href]);
  return null;
}

/**
 * Spustí úplné prednačítanie zadaných stránok a počká, kým dorazia celé ich dáta.
 * Router to neoznamuje a prvá požiadavka je len kostra trasy, tak na chvíľu sledujeme fetch:
 * čakáme na úplnú (nie „prefetch“) RSC odpoveď každej stránky až do konca jej obsahu.
 */
function prefetchAll(paths: string[], start: () => void): Promise<void> {
  const left = new Set(paths);
  if (!left.size) { start(); return Promise.resolve(); }
  const orig = window.fetch;
  return new Promise<void>((done) => {
    const finish = () => { if (window.fetch === wrapped) window.fetch = orig; done(); };
    const mark = (path: string) => { left.delete(path); if (!left.size) finish(); };
    const wrapped: typeof fetch = function (this: unknown, input, init) {
      const res = orig.call(this, input, init);
      try {
        const h = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
        const url = new URL(input instanceof Request ? input.url : String(input), location.href);
        if (h.get("rsc") && !h.get("next-router-prefetch") && left.has(url.pathname)) {
          res.then((r) => r.clone().arrayBuffer()).then(() => mark(url.pathname), () => mark(url.pathname));
        }
      } catch {}
      return res;
    };
    window.fetch = wrapped;
    setTimeout(finish, 10000);
    start();
  });
}

/** Statické značky úvodnej obrazovky (zobrazia sa len s html.splash). */
export function SplashScreen({ name }: { name: string }) {
  return (
    <div id="splash" aria-hidden="true">
      <div className="sp-in">
        <span className="sp-logo"><i /></span>
        <b className="sp-name">{name}</b>
        <span className="sp-bar" />
      </div>
    </div>
  );
}

/** Skript do <head>: v appke pridá triedu html.in-app; zobraz úvod len v nainštalovanej appke (alebo s ?splash=1) a len raz za spustenie. */
export const SPLASH_SCRIPT = `try{var q=location.search.indexOf("splash=1")>-1,a=matchMedia("(display-mode: standalone)").matches||matchMedia("(display-mode: fullscreen)").matches||navigator.standalone||document.referrer.indexOf("android-app://")===0;if(a||/(^|; )app=1/.test(document.cookie)||location.search.indexOf("zdroj=app")>-1)document.documentElement.classList.add("in-app");if(q||(a&&!sessionStorage.getItem("spl"))){document.documentElement.classList.add("splash");sessionStorage.setItem("spl","1")}}catch(e){}`;
