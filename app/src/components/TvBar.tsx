"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useI18n } from "./I18n";
import { Check, Sliders, X } from "./icons";

export type TvState = { day: number; kind: "all" | "tv" | "movie"; sort: "time" | "score"; ch: string[] };

function query(s: TvState) {
  const q = new URLSearchParams();
  if (s.day) q.set("day", String(s.day));
  if (s.kind !== "all") q.set("kind", s.kind);
  if (s.sort !== "time") q.set("sort", s.sort);
  if (s.ch.length) q.set("ch", s.ch.join("."));
  return q.size ? `?${q}` : "";
}

/** TV program: dni ako záložky a jeden rad filtrov (ako v katalógu). */
export default function TvBar({ state, days, channels }: { state: TvState; days: string[]; channels: { id: string; name: string; color: string; short: string }[] }) {
  const { d, href } = useI18n();
  const t = d.tvguide;
  const router = useRouter();
  const [, start] = useTransition();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open]);
  const go = (s: TvState) => start(() => router.push(`${href("/tv-program")}${query(s)}`, { scroll: false }));
  return (
    <>
      <nav className="tvtabs" aria-label={t.title}>
        {days.map((label, i) => <button key={i} aria-current={state.day === i ? "true" : undefined} onClick={() => go({ ...state, day: i, ch: state.ch })}>{label}</button>)}
      </nav>
      <div className="qbar">
        <button className="ibtn" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={t.filters} data-on={state.sort !== "time" || undefined}><Sliders /></button>
        <span className="qsep" aria-hidden="true" />
        <button className={`qchip${state.kind === "movie" ? " on" : ""}`} aria-pressed={state.kind === "movie"} onClick={() => go({ ...state, kind: state.kind === "movie" ? "all" : "movie" })}>{t.films}</button>
        <button className={`qchip${state.kind === "tv" ? " on" : ""}`} aria-pressed={state.kind === "tv"} onClick={() => go({ ...state, kind: state.kind === "tv" ? "all" : "tv" })}>{t.series}</button>
        {channels.map((c) => {
          const on = state.ch.includes(c.id);
          return (
            <button key={c.id} className="plogo tvch" aria-pressed={on} aria-label={c.name} title={c.name}
              onClick={() => go({ ...state, ch: on ? state.ch.filter((x) => x !== c.id) : [...state.ch, c.id] })}>
              <span style={{ background: c.color }}>{c.short}</span>
            </button>
          );
        })}
      </div>
      {open && (
        <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label={t.filters} onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="sheet sheet-sm">
            <div className="sheet-head"><h2>{t.sort}</h2><button className="round sm" onClick={() => setOpen(false)} aria-label={d.common.close}><X /></button></div>
            <div className="sortlist">
              {(["time", "score"] as const).map((k) => (
                <button key={k} aria-pressed={state.sort === k} onClick={() => { setOpen(false); go({ ...state, sort: k }); }}>
                  {k === "time" ? t.byTime : t.byScore}{state.sort === k && <Check />}
                </button>
              ))}
            </div>
            {channels.length > 0 && (
              <div className="sheet-body" style={{ paddingTop: 0 }}>
                <section><h3>{t.channels}</h3>
                  <div className="fopts">
                    <button className={`qchip${state.ch.length === 0 ? " on" : ""}`} onClick={() => { setOpen(false); go({ ...state, ch: [] }); }}>{t.allChannels}</button>
                    {channels.map((c) => {
                      const on = state.ch.includes(c.id);
                      return <button key={c.id} className={`qchip${on ? " on" : ""}`} onClick={() => go({ ...state, ch: on ? state.ch.filter((x) => x !== c.id) : [...state.ch, c.id] })}>{c.name}</button>;
                    })}
                  </div></section>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
