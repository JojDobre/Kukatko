"use client";
import { useRouter } from "next/navigation";
import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import { useEffect } from "react";
import { useI18n } from "./I18n";

/**
 * Úvodná obrazovka nainštalovanej appky. Kým beží animácia, načítame stránku,
 * písma a vopred aj hlavné záložky, aby boli prvé prechody okamžité.
 * Či sa má zobraziť, rozhodne už skript v <head> (trieda html.splash), aby nezablikala.
 */
export function SplashGate() {
  const router = useRouter();
  const { href } = useI18n();
  useEffect(() => {
    const root = document.documentElement;
    if (!root.classList.contains("splash")) return;
    ["/", "/catalog", "/charts", "/watchlist", "/profile"].forEach((p) => router.prefetch(href(p), { kind: PrefetchKind.FULL }));
    const loaded = new Promise<void>((r) => (document.readyState === "complete" ? r() : addEventListener("load", () => r(), { once: true })));
    const fonts = document.fonts?.ready ?? Promise.resolve();
    const min = new Promise((r) => setTimeout(r, 600));
    const max = new Promise((r) => setTimeout(r, 2500));
    let done = false;
    Promise.race([Promise.all([loaded, fonts, min]), max]).then(() => {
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
