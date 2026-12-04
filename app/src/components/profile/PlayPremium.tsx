"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useI18n } from "../I18n";
import { toast } from "../toast";
import { Crown } from "../icons";

const PLAY = "https://play.google.com/billing";
type Svc = { getDetails(ids: string[]): Promise<{ itemId: string; price: { currency: string; value: string } }[]>; listPurchases(): Promise<{ itemId: string; purchaseToken: string }[]> };
const dgs = () => (typeof window !== "undefined" && "getDigitalGoodsService" in window
  ? (window as unknown as { getDigitalGoodsService(m: string): Promise<Svc | null> }).getDigitalGoodsService(PLAY).catch(() => null) : Promise.resolve(null));

async function send(tokens: string[]) {
  const r = await fetch("/api/premium/play", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tokens }) }).catch(() => null);
  const j = r?.ok ? await r.json().catch(() => null) : null;
  return !!j?.ok;
}

/**
 * Prémium v profile. V Android appke sa platí cez Google Play (Digital Goods API + Payment Request),
 * na webe odkážeme na appku v Google Play.
 */
export default function PlayPremium({ site, sku, price, inApp, storeUrl, until, manageUrl }: {
  site: string; sku: string; price: string; inApp: boolean; storeUrl: string | null; until: string | null; manageUrl: string | null;
}) {
  const { d, fmt } = useI18n();
  const p = d.premium;
  const router = useRouter();
  const [svc, setSvc] = useState<Svc | null>(null);
  const [label, setLabel] = useState(price);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!inApp) return;
    let off = false;
    (async () => {
      const s = await dgs();
      if (!s || off) return;
      setSvc(s);
      try {
        const [det] = await s.getDetails([sku]);
        if (det && !off) setLabel(new Intl.NumberFormat(document.documentElement.lang || undefined, { style: "currency", currency: det.price.currency }).format(Number(det.price.value)));
      } catch {}
      // Obnova nákupu (nová inštalácia, iné zariadenie): Google Play vie, čo už má užívateľ zaplatené.
      if (!until) {
        try {
          const own = (await s.listPurchases()).filter((x) => x.itemId === sku).map((x) => x.purchaseToken);
          if (own.length && (await send(own)) && !off) { toast(p.restored); router.refresh(); }
        } catch {}
      }
    })();
    return () => { off = true; };
  }, [inApp, sku, until]); // eslint-disable-line react-hooks/exhaustive-deps

  async function buy() {
    if (!svc || typeof PaymentRequest === "undefined") { if (storeUrl) location.assign(storeUrl); return; }
    setBusy(true);
    try {
      const req = new PaymentRequest([{ supportedMethods: PLAY, data: { sku } }], { total: { label: p.title, amount: { currency: "EUR", value: "0" } } });
      const res = await req.show();
      const ok = await send([(res.details as { purchaseToken: string }).purchaseToken]);
      await res.complete(ok ? "success" : "fail");
      if (ok) { toast(p.thanks); router.refresh(); } else toast(p.error);
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") toast(p.error);
    } finally {
      setBusy(false);
    }
  }

  if (until) {
    return (
      <section className="tile w4 pf-prem on">
        <span className="pf-crown"><Crown /></span>
        <span className="pf-prem-t"><b>{p.activeTitle}</b><small>{fmt(p.activeSub, { date: until })}</small></span>
        {manageUrl && <a className="pf-prem-link" href={manageUrl} target="_blank" rel="noopener">{p.manage}</a>}
      </section>
    );
  }
  if (!inApp && !storeUrl) return null;
  return (
    <section className="tile w4 pf-prem">
      <div className="pf-prem-top">
        <span className="pf-crown"><Crown /></span>
        <span className="pf-prem-t"><b>{fmt(p.heading, { site })}</b><small>{fmt(p.sub, { price: label })}</small></span>
      </div>
      {inApp
        ? <button className="pf-prem-btn" disabled={busy} onClick={buy}>{p.buy}</button>
        : <a className="pf-prem-btn" href={storeUrl!} target="_blank" rel="noopener">{p.inPlay}</a>}
      <small className="pf-prem-note">{inApp ? p.playNote : p.webNote}</small>
    </section>
  );
}
