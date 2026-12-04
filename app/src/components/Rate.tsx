"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "./toast";
import { useI18n } from "./I18n";

/** Hodnotenie 1–10. Pre epizódu: endpoint="/api/rate-episode" a extra={{ season, episode }}. */
export default function Rate({ titleId, initial, auto = null, endpoint = "/api/rate", extra = {} }: { titleId: number; initial: number | null; auto?: { value: number; n: number } | null; endpoint?: string; extra?: Record<string, number> }) {
  const [v, setV] = useState(initial);
  const [, start] = useTransition();
  const router = useRouter();
  const { d, fmt } = useI18n();
  async function set(n: number) {
    const next = v === n ? null : n;
    const prev = v;
    setV(next);
    const res = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ titleId, ...extra, value: next }) }).catch(() => null);
    if (!res?.ok) { setV(prev); return toast(d.title.rateError); }
    toast(next ? fmt(d.title.rateSaved, { n: next }) : d.title.rateRemoved);
    start(() => router.refresh());
  }
  // Bez vlastného hodnotenia ukážeme (tlmene) priemer z hodnotení epizód; klik nastaví vlastné.
  const shown = v ?? auto?.value ?? null;
  const isAuto = v == null && auto != null;
  return (
    <>
      <div className="stars" role="group" aria-label={d.title.ratingGroup} data-auto={isAuto}>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <button key={n} data-on={shown != null && n <= shown} aria-pressed={v === n} onClick={() => set(n)}>{n}</button>
        ))}
      </div>
      {isAuto && <small className="muted rate-auto">{fmt(d.title.autoRating, { n: auto.n })}</small>}
    </>
  );
}
