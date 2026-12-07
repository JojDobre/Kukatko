"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Tenký pruh hore, ktorý sa ukáže hneď po ťuknutí na odkaz a zmizne, keď sa nová stránka
 * zobrazí. Dáva okamžitú odozvu aj tam, kde nie je kostra stránky (detail titulu, herca…).
 */
export default function NavProgress() {
  const path = usePathname();
  const search = useSearchParams();
  const [on, setOn] = useState(false);

  useEffect(() => setOn(false), [path, search]);

  useEffect(() => {
    function click(e: MouseEvent) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname.startsWith("/out/") || url.pathname.startsWith("/api/")) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      setOn(true);
    }
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, []);

  // Poistka: ak navigácia zlyhá alebo sa zruší, pruh po čase zmizne sám.
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => setOn(false), 12000);
    return () => clearTimeout(t);
  }, [on]);

  return <div className={`navprog${on ? " on" : ""}`} aria-hidden="true"><i /></div>;
}
