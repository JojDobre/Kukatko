"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

declare global { interface Window { adsbygoogle?: unknown[] } }

/**
 * Samotný blok <ins class="adsbygoogle">. Pri každom zobrazení (aj po prechode v appke bez
 * načítania stránky) ho naplní cez adsbygoogle.push. next/script s rovnakým id by sa spustil
 * len raz, preto to robíme tu.
 */
export default function AdIns({ client, slot, format, layoutKey }: { client: string; slot: string; format: string; layoutKey?: string }) {
  const ref = useRef<HTMLModElement>(null);
  const path = usePathname();
  useEffect(() => {
    const el = ref.current;
    if (!el || el.getAttribute("data-adsbygoogle-status")) return;
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch { /* blokovač reklám a pod. */ }
  }, [path]);
  return (
    <ins key={path} ref={ref} className="adsbygoogle" style={{ display: "block", width: "100%" }}
      data-ad-client={client} data-ad-slot={slot} data-ad-format={format}
      {...(layoutKey ? { "data-ad-layout-key": layoutKey } : { "data-full-width-responsive": "true" })} />
  );
}
