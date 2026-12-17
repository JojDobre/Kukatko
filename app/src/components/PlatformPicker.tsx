"use client";
import { useRouter } from "next/navigation";
import { prefsChanged } from "./Nav";
import { useState, useTransition } from "react";
import { useI18n } from "./I18n";
import { toast } from "./toast";
import { Check, X } from "./icons";

type P = { id: number; name: string; logo: string | null; color: string; short: string };

/** Karta cez celú šírku: otvorí výber vlastných platforiem (cookie + server pre upozornenia). */
export default function PlatformPicker({ provs, selected, region }: { provs: P[]; selected: number[]; region: string }) {
  const { d, fmt } = useI18n();
  const t = d.platform;
  const router = useRouter();
  const [, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(selected);
  async function save() {
    document.cookie = `plats_${region}=${sel.join(".")}; path=/; max-age=31536000; samesite=lax`;
    const r = await fetch("/api/platforms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ region, ids: sel }) }).catch(() => null);
    toast(r?.ok ? d.profile.saved : d.follow.saveError);
    setOpen(false);
    start(() => prefsChanged(router));
  }
  const mine = provs.filter((p) => selected.includes(p.id));
  return (
    <>
      <button className="tile w4 ppick" onClick={() => { setSel(selected); setOpen(true); }} aria-haspopup="dialog">
        <span className="ppick-txt"><b>{t.pickTitle}</b><small>{t.pickSub}</small></span>
        <span className="ppick-logos" aria-hidden="true">
          {mine.slice(0, 4).map((p) => <span key={p.id} style={{ background: p.color }}>{p.logo ? <img src={p.logo} alt="" /> : p.short}</span>)}
          <span className="ppick-plus">+</span>
        </span>
      </button>
      {open && (
        <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label={t.pickTitle} onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="sheet sheet-sm">
            <div className="sheet-head"><h2>{t.pickTitle}</h2><button className="round sm" onClick={() => setOpen(false)} aria-label={d.common.close}><X /></button></div>
            <div className="sheet-body">
              <p className="muted" style={{ fontSize: 13.5 }}>{t.pickSub}</p>
              <div className="ppick-grid">
                {provs.map((p) => {
                  const on = sel.includes(p.id);
                  return (
                    <button key={p.id} className="ppick-item" aria-pressed={on} onClick={() => setSel(on ? sel.filter((x) => x !== p.id) : [...sel, p.id])}>
                      <span className="ppick-logo" style={{ background: p.color }}>{p.logo ? <img src={p.logo} alt="" /> : p.short}{on && <i><Check /></i>}</span>
                      <small>{p.name}</small>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="sheet-foot">
              <span className="muted" style={{ marginRight: "auto", alignSelf: "center", fontSize: 13.5 }}>{fmt(t.pickCount, { n: sel.length })}</span>
              <button className="btn" onClick={save}>{t.save}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
