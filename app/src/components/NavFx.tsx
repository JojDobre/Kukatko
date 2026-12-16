"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Správanie prechodov ako v appke:
 *  - druh prechodu (karta v spodnom menu / ďalšia stránka / späť) pre animáciu v PageFx,
 *  - okamžitá odozva po ťuknutí: pri titule hneď kostra detailu s jeho plagátom, pri ostatných
 *    stránkach kostra, ak nová stránka nie je do 150 ms (prednačítané stránky sa ukážu hneď),
 *  - tenký pruh hore ako poistka,
 *  - v appke vypne menu po dlhom podržaní odkazu alebo obrázka (pôsobí ako prehliadač).
 */
export type NavKind = "tab" | "push" | "back";
declare global { interface Window { __seenoNav?: NavKind } }

/** Detail filmu alebo seriálu (nie sezóna/epizóda). */
const TITLE = /^(?:\/[a-z]{2})?\/(?:tv|movie)\/\d+[^/]*$/;

export default function NavFx() {
  const path = usePathname();
  const search = useSearchParams();
  const router = useRouter();
  const [bar, setBar] = useState(false);
  const [ov, setOv] = useState<null | { kind: "title" | "page"; img: string | null }>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setBar(false); setOv(null);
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
      if (tab || url.pathname === location.pathname) return; // karty sú prednačítané, filtre v rámci stránky nezakrývame
      if (TITLE.test(url.pathname)) {
        const img = a.querySelector("img")?.getAttribute("src") ?? null;
        setOv({ kind: "title", img });
        return;
      }
      timer.current = setTimeout(() => setOv({ kind: "page", img: null }), 150);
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
    const t = setTimeout(() => { setBar(false); setOv(null); }, 12000);
    return () => clearTimeout(t);
  }, [bar, ov]);

  return (
    <>
      <div className={`navprog${bar ? " on" : ""}`} aria-hidden="true"><i /></div>
      {ov && (
        <div className={`nav-ov nav-ov-${ov.kind}`} aria-hidden="true">
          {ov.kind === "title" ? (
            <div className="skel nov-detail">
              <div className="nov-hero">
                {ov.img && <img className="nov-bg" src={ov.img} alt="" />}
                {ov.img ? <img className="nov-poster" src={ov.img} alt="" /> : <i className="nov-poster" />}
              </div>
              <i className="nov-line w60" /><i className="nov-line w40" />
              <div className="nov-chips"><i /><i /><i /></div>
              <i className="nov-block" /><i className="nov-block short" />
            </div>
          ) : (
            <div className="bento skel">
              <div className="tile w4 sk-hero" />
              <div className="tile w4 sk-row"><i /><i /><i /><i /></div>
              <div className="tile w4 sk-posters">{Array.from({ length: 6 }, (_, i) => <i key={i} />)}</div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
