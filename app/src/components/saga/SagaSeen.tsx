"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useI18n } from "../I18n";
import { toast, watchedDone } from "../toast";
import { Check } from "../icons";

/** Odškrtnutie filmu priamo v poradí série. */
export default function SagaSeen({ titleId, name, seen }: { titleId: number; name: string; seen: boolean }) {
  const { d } = useI18n();
  const [on, setOn] = useState(seen);
  useEffect(() => setOn(seen), [seen]);
  const [, start] = useTransition();
  const router = useRouter();
  async function click() {
    const v = !on;
    setOn(v);
    const r = await fetch("/api/watched", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ titleId, season: 0, on: v }) }).catch(() => null);
    if (!r?.ok) { setOn(!v); return toast(d.follow.saveError); }
    void watchedDone(r);
    start(() => router.refresh());
  }
  return <button className="sgchk" aria-pressed={on} aria-label={`${on ? d.saga.seen : d.saga.markSeen}: ${name}`} title={on ? d.saga.seen : d.saga.markSeen} onClick={click}><Check /></button>;
}
