"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "../I18n";

type SheetPromo = { id: number; headline: string; body: string | null; image: string | null };

const DAY = 864e5;
const SKIP_AFTER = 3;          // „Preskočiť“ až po 3 s
const AFTER_NAVS = 3;          // najskôr pri 3. prechode medzi stránkami v jednej návšteve
const store = {
  get(k: string, s: Storage | undefined) { try { return s?.getItem(k) ?? null; } catch { return null; } },
  set(k: string, v: string, s: Storage | undefined) { try { s?.setItem(k, v); } catch { /* súkromné okno */ } },
};

/**
 * Klientská časť reklám (len pre návštevníkov bez prémia):
 *  - C: lišta Google „Anchor“ sa nesmie prekrývať so spodným menu, menu posunieme nad ňu
 *  - E: vlastný panel „Odporúčané“ zospodu medzi stránkami (bez Google reklám), max. raz za deň,
 *       nikdy v prvý deň používania a nikdy pri prvom otvorení
 */
export default function AdsClient({ sheet, canBuy }: { sheet: boolean; canBuy: boolean }) {
  useAnchorFit();
  return sheet ? <PromoSheet canBuy={canBuy} /> : null;
}

function useAnchorFit() {
  useEffect(() => {
    const root = document.documentElement;
    const fit = () => {
      let h = 0;
      document.querySelectorAll<HTMLElement>("ins.adsbygoogle[data-anchor-status]").forEach((el) => {
        if (el.getAttribute("data-anchor-status") !== "displayed") return;
        const r = el.getBoundingClientRect();
        if (r.height > 0 && r.bottom >= innerHeight - 4) h = Math.max(h, Math.round(r.height));
      });
      root.style.setProperty("--anchor-h", `${h}px`);
    };
    const mo = new MutationObserver(fit);
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-anchor-status", "style"] });
    addEventListener("resize", fit);
    fit();
    return () => { mo.disconnect(); removeEventListener("resize", fit); root.style.removeProperty("--anchor-h"); };
  }, []);
}

function PromoSheet({ canBuy }: { canBuy: boolean }) {
  const { lang, d, href, fmt } = useI18n();
  const path = usePathname();
  const first = useRef(true);
  const [promo, setPromo] = useState<SheetPromo | null>(null);
  const [left, setLeft] = useState(SKIP_AFTER);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const ls = typeof localStorage === "undefined" ? undefined : localStorage;
    const ss = typeof sessionStorage === "undefined" ? undefined : sessionStorage;
    const now = Date.now();
    if (!store.get("seeno.first", ls)) store.set("seeno.first", String(now), ls);
    if (first.current) { first.current = false; return; }   // samotné otvorenie appky sa neráta
    const navs = Number(store.get("seeno.navs", ss) ?? 0) + 1;
    store.set("seeno.navs", String(navs), ss);
    if (navs !== AFTER_NAVS) return;
    if (now - Number(store.get("seeno.first", ls) ?? now) < DAY) return;
    if (now - Number(store.get("seeno.sheet", ls) ?? 0) < DAY) return;
    if (/\/(profile|about|together|transfer)(\/|$)/.test(path)) return;
    const ctl = new AbortController();
    fetch(`/api/promo?lang=${lang}`, { signal: ctl.signal })
      .then((r) => r.json())
      .then((j: { promo: SheetPromo | null }) => {
        if (!j.promo) return;
        store.set("seeno.sheet", String(Date.now()), ls);
        setPromo(j.promo); setLeft(SKIP_AFTER); setOpen(true);
      })
      .catch(() => {});
    return () => ctl.abort();
  }, [path, lang]);

  useEffect(() => {
    if (!open || left <= 0) return;
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [open, left]);

  const close = useCallback(() => { if (left <= 0) setOpen(false); }, [left]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [open, close]);

  if (!promo || !open) return null;
  return (
    <div className="adsheet-wrap" onClick={close}>
      <div className="adsheet" role="dialog" aria-modal="true" aria-labelledby="adsheet-h" onClick={(e) => e.stopPropagation()}>
        <span className="adsheet-grip" aria-hidden="true" />
        <div className="adsheet-top">
          <span className="adsheet-tag">{d.promo.recommended}</span>
          <button type="button" className="adsheet-skip" onClick={close} disabled={left > 0} aria-live="polite">
            {left > 0 ? fmt(d.promo.skipIn, { n: left }) : d.promo.skip}
          </button>
        </div>
        <div className="adsheet-pic">
          {promo.image && <img src={promo.image} alt="" />}
          <b id="adsheet-h">{promo.headline}</b>
        </div>
        {promo.body && <p>{promo.body}</p>}
        <a className="btn adsheet-cta" href={`/out/promo/${promo.id}`} target="_blank" rel="sponsored noopener" onClick={() => setOpen(false)}>{d.promo.cta}</a>
        {canBuy && <Link className="adsheet-off" href={href("/profile")} onClick={() => setOpen(false)}>{d.promo.noAds}</Link>}
      </div>
    </div>
  );
}
