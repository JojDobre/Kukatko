"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Bell, Calendar, Chart, Grid, Layers, List, Search, Tv, User } from "./icons";
import { useI18n } from "./I18n";
import LangSwitch from "./LangSwitch";
import { DEFAULT_LANG } from "@/lib/locales";

function useItems(tv = false) {
  const { d, href } = useI18n();
  return [
    { key: "home", href: href("/"), label: d.nav.home, icon: <Grid /> },
    { key: "catalog", href: href("/catalog"), label: d.nav.catalog, icon: <List /> },
    { key: "charts", href: href("/charts"), label: d.nav.charts, icon: <Chart /> },
    ...(tv ? [{ key: "tvguide", href: href("/tv-program"), label: d.tvguide.nav, icon: <Tv />, desktopOnly: true }] : []),
    { key: "sagas", href: href("/sagas"), label: d.saga.title, icon: <Layers />, desktopOnly: true },
    { key: "calendar", href: href("/calendar"), label: d.more.calendar, icon: <Calendar />, desktopOnly: true },
    { key: "watchlist", href: href("/watchlist"), label: d.nav.watchlist, icon: <Bell /> },
    { key: "profile", href: href("/profile"), label: d.nav.profile, icon: <User /> },
  ];
}

// Proxy prepisuje adresy bez predpony na /sk/…, preto porovnávame bez predvoleného jazyka.
const norm = (p: string) => p.replace(new RegExp(`^/${DEFAULT_LANG}(?=/|$)`), "") || "/";
const isActive = (path: string, h: string, home: string) => {
  const p = norm(path), x = norm(h), hm = norm(home);
  return x === hm ? p === hm : p === x || p.startsWith(x + "/");
};

export function TopNav({ badge, tv }: { badge: number; tv: boolean }) {
  const path = usePathname();
  const items = useItems(tv);
  const { d, href, plural } = useI18n();
  return (
    <>
      <nav className="nav" aria-label={d.nav.home}>
        {items.map((i) => <Link key={i.key} href={i.href} prefetch aria-current={isActive(path, i.href, items[0].href) ? "page" : undefined}>{i.label}</Link>)}
      </nav>
      <LangSwitch />
      <Link className="round" href={href("/search")} aria-label={d.nav.search}><Search size={19} /></Link>
      <Link className="round hide-m" href={href("/watchlist")} aria-label={`${d.nav.notifications}${badge ? `: ${d.nav.thisWeekBadge.replace("{n}", String(badge))}` : ""}`}>
        <Bell />
        {badge > 0 && <span className="dotc">{badge}</span>}
      </Link>
    </>
  );
}

/** Posledná pozícia scrollu každej karty spodného menu. */
const tabScroll = new Map<string, number>();

export function TabBar() {
  const path = usePathname();
  const items = useItems().filter((i) => !i.desktopOnly);
  usePrefetchTabs(items.map((i) => i.href), path);
  const home = items[0].href;
  // Po kliknutí hneď presunieme zvýraznenie, nečakáme na načítanie stránky.
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => setPending(null), [path]);
  // Každá karta si pamätá, kam bola odscrollovaná, a po návrate na ňu sa tam vráti (ako v appke).
  const restore = useRef<number | null>(null);
  useEffect(() => {
    const y = restore.current;
    restore.current = null;
    if (y === null) return;
    if (y === 0) { scrollTo(0, 0); return; }
    // Obsah môže ešte dobiehať, tak to skúšame, kým nie je stránka dosť dlhá (najviac ~0,6 s).
    let n = 0, raf = 0;
    const go = () => {
      const max = document.documentElement.scrollHeight - innerHeight;
      scrollTo(0, Math.min(y, Math.max(0, max)));
      if (max < y && n++ < 36) raf = requestAnimationFrame(go);
    };
    raf = requestAnimationFrame(go);
    const stop = () => cancelAnimationFrame(raf);
    addEventListener("touchstart", stop, { once: true, passive: true });
    addEventListener("wheel", stop, { once: true, passive: true });
    return () => { stop(); removeEventListener("touchstart", stop); removeEventListener("wheel", stop); };
  }, [path]);
  // Na stránke mimo kariet (detail titulu, herec…) ostane zvýraznená karta, z ktorej si prišiel,
  // ako v natívnych appkách. Bublina tak pri otvorení detailu nezmizne a ikony neposkakujú.
  const match = items.find((i) => isActive(path, i.href, home))?.href ?? null;
  const lastTab = useRef<string | null>(match);
  if (match) lastTab.current = match;
  const active = pending ?? match ?? lastTab.current;
  const nav = useRef<HTMLElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  // Bublina plynule sleduje aktívnu položku aj počas toho, ako sa položka rozširuje o popis.
  useLayoutEffect(() => {
    const n = nav.current, p = pill.current;
    if (!n || !p) return;
    const place = () => {
      const a = n.querySelector<HTMLElement>('a[data-on="true"]');
      if (!a) { p.style.opacity = "0"; return; }
      p.style.opacity = "1";
      p.style.width = `${a.offsetWidth}px`;
      p.style.transform = `translateX(${a.offsetLeft}px)`;
    };
    place();
    // ResizeObserver hlási zmenu šírky položiek počas ich rozbaľovania až po výpočte rozloženia,
    // takže bublina ide plynulo bez vynúteného prepočtu celej stránky v každom snímku
    // (to predtým brzdilo vykreslenie novej stránky po ťuknutí).
    const ro = new ResizeObserver(place);
    ro.observe(n);
    n.querySelectorAll("a").forEach((a) => ro.observe(a));
    return () => ro.disconnect();
  }, [active]);
  return (
    <nav className="tabbar" aria-label="Menu" ref={nav}>
      <span className="tb-pill" ref={pill} aria-hidden="true" />
      {items.map((i) => {
        const on = i.href === active;
        return (
          <Link key={i.key} href={i.href} prefetch scroll={false} aria-label={i.label} data-on={on} aria-current={isActive(path, i.href, home) ? "page" : undefined}
            onClick={(e) => {
              if (on) {
                // Opätovné ťuknutie na aktívnu kartu: na jej hlavnej stránke plynulo hore, inde späť na ňu.
                if (norm(path) === norm(i.href)) { e.preventDefault(); scrollTo({ top: 0, behavior: "smooth" }); }
                else restore.current = 0;
                return;
              }
              const cur = items.find((x) => isActive(path, x.href, home));
              if (cur) tabScroll.set(cur.href, scrollY);
              restore.current = tabScroll.get(i.href) ?? 0;
              setPending(i.href);
            }}>
            {i.icon}<span>{i.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Hlavné stránky (karty spodného menu) prednačítame hneď po otvorení appky, po návrate do nej
 * a po prechode medzi stránkami, ak je predošlé prednačítanie staršie ako 90 s. Prednačítané
 * stránky drží router podľa staleTimes.static v next.config, takže ťuknutie na kartu je okamžité.
 * Next.js sám prednačíta odkaz len raz, keď sa objaví na obrazovke, a spodné menu je viditeľné
 * stále, takže po vypršaní by sa už neobnovilo.
 */
const PREFS_EVENT = "seeno:prefs";
/**
 * Volá sa po zmene krajiny alebo platforiem: zahodí prednačítané stránky v routeri
 * (router.refresh) a karty spodného menu prednačíta nanovo, už s novým nastavením.
 */
export function prefsChanged(router: { refresh: () => void }) {
  router.refresh();
  dispatchEvent(new Event(PREFS_EVENT));
}

function usePrefetchTabs(hrefs: string[], path: string) {
  const router = useRouter();
  const last = useRef(0);
  const key = hrefs.join("|");
  useEffect(() => {
    const run = () => {
      if (document.visibilityState !== "visible" || Date.now() - last.current < 90_000) return;
      last.current = Date.now();
      const go = () => key.split("|").forEach((h) => { if (h !== path) router.prefetch(h, { kind: PrefetchKind.FULL }); });
      if ("requestIdleCallback" in window) requestIdleCallback(go, { timeout: 2000 }); else setTimeout(go, 300);
    };
    // Zmena krajiny alebo platforiem: staré prednačítané karty už neplatia, stiahneme ich nanovo.
    const changed = () => { last.current = 0; setTimeout(run, 400); };
    run();
    document.addEventListener("visibilitychange", run);
    addEventListener(PREFS_EVENT, changed);
    return () => { document.removeEventListener("visibilitychange", run); removeEventListener(PREFS_EVENT, changed); };
  }, [router, key, path]);
}
