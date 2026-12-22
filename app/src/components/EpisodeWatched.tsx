"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useI18n } from "./I18n";
import { toast, watchedDone } from "./toast";
import { Check } from "./icons";

/** Tlačidlo „Pozreté“ na stránke epizódy. */
export default function EpisodeWatched({ titleId, season, episode, initial, disabled, variant = "btn" }: { titleId: number; season: number; episode: number; initial: boolean; disabled: boolean; variant?: "btn" | "glass" | "wide" }) {
  const { d } = useI18n();
  const [on, setOn] = useState(initial);
  const [, start] = useTransition();
  const router = useRouter();
  async function click() {
    const next = !on;
    setOn(next);
    const r = await fetch("/api/watched", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ titleId, season, episode, on: next }) }).catch(() => null);
    if (!r?.ok) { setOn(!next); return toast(d.follow.saveError); }
    void watchedDone(r);
    start(() => router.refresh());
  }
  if (variant === "glass")
    return <button className="gbtn" aria-pressed={on} disabled={disabled} aria-label={d.episode.markWatched} title={d.episode.markWatched} onClick={click}><Check /></button>;
  if (variant === "wide")
    return <button className={`btn wide big2${on ? " soft on" : ""}`} aria-pressed={on} onClick={click}><Check />{on ? d.episode.watched : d.dt.markSeen}</button>;
  return (
    <button className={`btn${on ? " soft on" : ""}`} aria-pressed={on} disabled={disabled} onClick={click}>
      <Check />{disabled ? d.episode.notAired : on ? d.episode.watched : d.episode.markWatched}
    </button>
  );
}
