import Link from "next/link";
import { dict } from "@/lib/i18n";
import { href, type Lang } from "@/lib/locales";
import { playEnabled } from "@/lib/google";
import AdIns from "./ads/AdIns";

/**
 * Reklamné bloky Google AdSense v štýle appky (dlaždica so štítkom „Reklama“ a odkazom na Prémium).
 *  - feed  (A): natívna reklama „In-feed“ medzi sekciami Domova
 *  - rect  (B): rámik 300×250 v detaile titulu
 *  - page  (F): vodorovná reklama v zozname (katalóg)
 * Zobrazí sa len pri nastavenom ADSENSE_CLIENT a ID bloku a len bez prémia.
 * Súhlas s cookies rieši Google (CMP).
 */
export type AdVariant = "feed" | "rect" | "page";

function slotFor(v: AdVariant) {
  const env = process.env;
  const own = v === "feed" ? env.ADSENSE_SLOT_FEED : v === "rect" ? env.ADSENSE_SLOT_TITLE : env.ADSENSE_SLOT_PAGE;
  return own || env.ADSENSE_SLOT || null;
}

export default function AdSlot({ variant, lang, hidden = false }: { variant: AdVariant; lang: Lang; hidden?: boolean }) {
  const client = process.env.ADSENSE_CLIENT;
  const slot = slotFor(variant);
  if (!client || !slot || hidden) return null;
  const d = dict(lang).promo;
  // In-feed potrebuje „layout key“ z AdSense; bez neho použijeme bežný responzívny blok.
  const layoutKey = variant === "feed" && process.env.ADSENSE_SLOT_FEED ? process.env.ADSENSE_FEED_LAYOUT_KEY : undefined;
  return (
    <aside className={`tile w4 adt adt-${variant}`} aria-label={d.label}>
      <div className="adt-head">
        <span className="adt-label">{d.label}</span>
        {playEnabled() && <Link href={href(lang, "/profile")} className="adt-off">{d.noAds}</Link>}
      </div>
      <div className="adt-box">
        <AdIns client={client} slot={slot} format={layoutKey ? "fluid" : variant === "rect" ? "rectangle" : "auto"} layoutKey={layoutKey} />
      </div>
    </aside>
  );
}
