import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { dict } from "@/lib/i18n";
import { href, type Lang } from "@/lib/locales";
import { useShell } from "../data";
import { adsNative, registerAd } from "./ui";

/**
 * Reklama v natívnej appke: dlaždica medzi sekciami (rovnaký vzhľad ako na webe – štítok „Reklama“
 * a odkaz na Prémium). Do vyhradeného miesta vloží Android reklamu AdMob, ktorá sa posúva so stránkou.
 * Kým sa reklama nenačíta, dlaždica nie je vidieť; ak sa nenačíta, nezostane po nej prázdne miesto.
 */
export type AdVariant = "feed" | "rect" | "page";
const MAX: Record<AdVariant, number> = { feed: 250, rect: 250, page: 250 };

export default function AdSlot({ variant, lang, hidden = false }: { variant: AdVariant; lang: Lang; hidden?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"wait" | "loaded" | "failed">("wait");
  const [h, setH] = useState(MAX[variant]);
  const canBuy = useShell(lang)?.canBuy;

  useEffect(() => {
    if (hidden || !box.current) return;
    return registerAd(`${variant}:${location.pathname}`, box.current, MAX[variant], (s, hh) => {
      setState(s);
      if (s === "loaded" && hh) setH(hh);
    });
  }, [hidden, variant]);

  if (hidden || !adsNative() || state === "failed") return null;
  const d = dict(lang).promo;
  return (
    <aside className={`tile w4 adt adt-${variant} adt-app${state === "loaded" ? " on" : ""}`} aria-label={d.label}>
      <div className="adt-head">
        <span className="adt-label">{d.label}</span>
        {canBuy && <Link href={href(lang, "/profile")} className="adt-off">{d.noAds}</Link>}
      </div>
      <div className="adt-box" ref={box} style={{ height: h }} />
    </aside>
  );
}
