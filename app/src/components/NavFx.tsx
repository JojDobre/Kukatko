"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Správanie prechodov ako v appke:
 *  - druh prechodu (karta v spodnom menu / ďalšia stránka / späť) pre animáciu v PageFx,
 *  - okamžitá odozva po ťuknutí: ak nová stránka nie je do 120 ms, v strede sa ukáže krúžok
 *    načítania (aktuálna stránka ostane pod ním, nič nepreblikáva),
 *  - tenký pruh hore ako poistka,
 *  - v appke vypne menu po dlhom podržaní odkazu alebo obrázka (pôsobí ako prehliadač).
 */
export type NavKind = "tab" | "push" | "back";
declare global { interface Window { __seenoNav?: NavKind } }

/** Detail filmu, seriálu, epizódy alebo herca – tie sa prednačítajú už pri dotyku. */
const TITLE = /^(?:\/[a-z]{2})?\/(?:tv|movie|person)\/\d+/;

export default function NavFx() {
  const path = usePathname();
  const search = useSearchParams();
  const router = useRouter();
  const [bar, setBar] = useState(false);
  const [ov, setOv] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setBar(false); setOv(false);
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
  }, [path, search]);

  useEffect(() => {
    function click(e: MouseEvent) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname.startsWith("/out/") || url.pathname.startsWith("/api/")) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      const tab = !!a.closest(".tabbar, .head");
      window.__seenoNav = tab ? "tab" : "push";
      setBar(true);
      if (url.pathname === location.pathname) return; // filtre v rámci stránky nezakrývame
      // Karty bývajú prednačítané, tam krúžok ukážeme len pri dlhšom čakaní.
      timer.current = setTimeout(() => setOv(true), tab ? 250 : 120);
    }
    // Detail titulu začneme načítavať už pri dotyku prstom, nie až pri pustení (získa ~100 ms).
    function down(e: PointerEvent) {
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank") return;
      const url = new URL(a.href, location.href);
      if (url.origin === location.origin && TITLE.test(url.pathname)) router.prefetch(url.pathname + url.search);
    }
    // Späť/dopredu: Navigation API (Chrome, appka) to ohlási ešte pred vykreslením, popstate je záloha.
    type NavEv = Event & { navigationType?: string; destination?: { index: number } };
    const nav = (window as unknown as { navigation?: EventTarget & { currentEntry?: { index: number } } }).navigation;
    const traverse = (e: Event) => {
      const n = e as NavEv;
      if (n.navigationType !== "traverse") return;
      window.__seenoNav = (n.destination?.index ?? 0) < (nav?.currentEntry?.index ?? 0) ? "back" : "push";
    };
    nav?.addEventListener("navigate", traverse);
    const pop = () => { if (!nav) window.__seenoNav = "back"; };
    const menu = (e: Event) => {
      if (document.documentElement.classList.contains("in-app") && (e.target as Element | null)?.closest?.("a, img")) e.preventDefault();
    };
    document.addEventListener("click", click, true);
    document.addEventListener("pointerdown", down, { capture: true, passive: true });
    addEventListener("popstate", pop);
    document.addEventListener("contextmenu", menu);
    return () => { document.removeEventListener("click", click, true); document.removeEventListener("pointerdown", down, true); removeEventListener("popstate", pop); nav?.removeEventListener("navigate", traverse); document.removeEventListener("contextmenu", menu); };
  }, [router]);

  // Poistka: ak navigácia zlyhá alebo sa zruší, všetko po čase zmizne.
  useEffect(() => {
    if (!bar && !ov) return;
    const t = setTimeout(() => { setBar(false); setOv(false); }, 12000);
    return () => clearTimeout(t);
  }, [bar, ov]);

  return (
    <>
      <div className={`navprog${bar ? " on" : ""}`} aria-hidden="true"><i /></div>
      {ov && <div className="nav-spin" role="progressbar" aria-busy="true"><i /></div>}
    </>
  );
}
