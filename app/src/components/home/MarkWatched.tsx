"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useI18n } from "../I18n";
import { toast, watchedDone } from "../toast";
import { Check } from "../icons";

/** Domov – „Pozreté“ pri ďalšej epizóde: označí ju a obnoví blok (posunie sa na ďalšiu). */
export default function MarkWatched({ titleId, season, episode, variant = "btn", label }: { titleId: number; season: number; episode: number; variant?: "btn" | "round" | "hero"; label?: string }) {
  const { d } = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [, start] = useTransition();
  async function click() {
    setBusy(true);
    const r = await fetch("/api/watched", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ titleId, season, episode, on: true }) }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return toast(d.follow.saveError);
    void watchedDone(r);
    start(() => router.refresh());
  }
  if (variant === "round") return <button className="wl-chk" onClick={(e) => { e.preventDefault(); click(); }} disabled={busy} aria-label={label ?? d.home.watched}><Check /></button>;
  if (variant === "hero") return <button className="wl-hbtn" onClick={(e) => { e.preventDefault(); click(); }} disabled={busy}><Check />{label ?? d.home.watched}</button>;
  return <button className="btn accent wide" onClick={click} disabled={busy}><Check />{d.home.watched}</button>;
}
