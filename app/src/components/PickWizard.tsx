"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useI18n } from "./I18n";
import { Back, Bolt, Brain, Clock, Dice, Film, Flame, Ghost, Heart, Smile, Tv, Users } from "./icons";

const MOODS = [
  ["relax", Smile, "#E0A21F"], ["tense", Bolt, "#D81F26"], ["think", Brain, "#1A3FA0"], ["action", Flame, "#E0452E"],
  ["romance", Heart, "#E0157A"], ["scary", Ghost, "#3A3A3C"], ["family", Users, "#16A361"], ["surprise", Dice, "#5B2BE0"],
] as const;

/** Tri otázky, každá na samostatnej obrazovke. Výber hneď posunie ďalej, posledný ukáže tipy. */
export default function PickWizard({ initial }: { initial: { mood?: string; kind?: string; time?: string } }) {
  const { d, href } = useI18n();
  const p = d.pick;
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [v, setV] = useState({ mood: initial.mood ?? "", kind: initial.kind ?? "", time: initial.time ?? "" });

  function choose(key: "mood" | "kind" | "time", val: string) {
    const next = { ...v, [key]: val };
    setV(next);
    if (key === "time" || step === 2) {
      router.push(href(`/pick?mood=${next.mood}&kind=${next.kind}&time=${next.time}&seed=${Math.floor(Math.random() * 1e6)}`));
    } else setTimeout(() => setStep((s) => Math.min(2, s + 1)), 160);
  }
  const tile = (key: "mood" | "kind" | "time", val: string, label: string, Icon: () => React.ReactElement, color: string) => (
    <button key={val} className={`pk-opt${v[key] === val ? " on" : ""}`} style={{ "--c": color } as React.CSSProperties}
      aria-pressed={v[key] === val} onClick={() => choose(key, val)}>
      <span className="pk-ic"><Icon /></span><b>{label}</b>
    </button>
  );
  const q = [p.mood, p.kind, p.time][step];

  return (
    <div className="pk-wiz">
      <div className="pk-top">
        <button className="round sm" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} aria-label={p.back}><Back /></button>
        <small className="mono muted">{p.step.replace("{n}", String(step + 1))}</small>
        <span style={{ width: 36 }} />
      </div>
      <div className="pk-dots" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} className={i <= step ? "on" : ""} />)}</div>
      <h2 className="pk-q" aria-live="polite">{q}</h2>
      {step === 0 && <div className="pk-grid">{MOODS.map(([m, I, c]) => tile("mood", m, p.moods[m], I, c))}</div>}
      {step === 1 && <div className="pk-grid one">
        {tile("kind", "movie", d.common.movie, Film, "#E0452E")}{tile("kind", "tv", d.common.tv, Tv, "#1399C6")}{tile("kind", "any", p.either, Dice, "#5B2BE0")}
      </div>}
      {step === 2 && <div className="pk-grid one">
        {tile("time", "short", p.times.short, Clock, "#16A361")}{tile("time", "medium", p.times.medium, Clock, "#E0A21F")}{tile("time", "long", p.times.long, Clock, "#5B2BE0")}
      </div>}
    </div>
  );
}
