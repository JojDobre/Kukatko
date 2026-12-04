"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useI18n } from "./I18n";
import { Sliders, X } from "./icons";
import { calQuery, type CalState } from "@/lib/calendarUrl";

type Prov = { id: number; name: string; logo: string | null; color: string; short: string };

/** Kalendár: ikona filtra (žáner, len premiéry), sledované, typ a platformy ako v katalógu. */
export default function CalBar({ base, state, defMonth, provs, genres, myPlats }: {
  base: string; state: CalState; defMonth: string; provs: Prov[]; genres: { ids: number[]; name: string }[]; myPlats: number[];
}) {
  const { d } = useI18n();
  const c = d.calendar;
  const router = useRouter();
  const [, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(state);
  useEffect(() => setDraft(state), [JSON.stringify(state)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [open]);

  const go = (s: CalState) => start(() => router.push(base + calQuery(s, defMonth), { scroll: false }));
  const isMine = myPlats.length > 0 && myPlats.every((id) => state.providers.includes(id)) && state.providers.every((id) => myPlats.includes(id));
  const count = (state.genre ? 1 : 0) + (state.prem ? 1 : 0);
  const chip = (on: boolean, label: string, click: () => void, key?: string) => (
    <button key={key ?? label} className={`qchip${on ? " on" : ""}`} aria-pressed={on} onClick={click}>{label}</button>
  );

  return (
    <>
      <div className="qbar">
        <button className="ibtn" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={c.filtersTitle}><Sliders />{count > 0 && <i>{count}</i>}</button>
        <span className="qsep" aria-hidden="true" />
        {state.genre && <button className="qchip on" onClick={() => go({ ...state, genre: null })}>{genres.find((g) => g.ids.join(".") === state.genre)?.name ?? c.genre}<X /></button>}
        {state.prem && <button className="qchip on" onClick={() => go({ ...state, prem: false })}>{c.premieresOnly}<X /></button>}
        {chip(state.mine, c.onlyMine, () => go({ ...state, mine: !state.mine }))}
        {chip(state.kind === "tv", c.tvs, () => go({ ...state, kind: state.kind === "tv" ? null : "tv" }))}
        {chip(state.kind === "movie", c.movies, () => go({ ...state, kind: state.kind === "movie" ? null : "movie" }))}
        {myPlats.length > 0 && chip(isMine, c.mine, () => go({ ...state, providers: isMine ? [] : [...myPlats] }))}
        {provs.map((p) => {
          const on = state.providers.includes(p.id);
          return (
            <button key={p.id} className="plogo" aria-pressed={on} aria-label={p.name} title={p.name}
              onClick={() => go({ ...state, providers: on ? state.providers.filter((x) => x !== p.id) : [...state.providers, p.id] })}>
              {p.logo ? <img src={p.logo} alt="" /> : <span style={{ background: p.color }}>{p.short}</span>}
            </button>
          );
        })}
      </div>

      {open && (
        <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label={c.filtersTitle} onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="sheet sheet-sm">
            <div className="sheet-head"><h2>{c.filtersTitle}</h2><button className="round sm" onClick={() => setOpen(false)} aria-label={d.common.close}><X /></button></div>
            <div className="sheet-body">
              <section><h3>{c.premiere.charAt(0).toUpperCase() + c.premiere.slice(1)}</h3>
                <div className="fopts">
                  {chip(!draft.prem, c.all, () => setDraft({ ...draft, prem: false }), "p0")}
                  {chip(draft.prem, c.premieresOnly, () => setDraft({ ...draft, prem: true }), "p1")}
                </div></section>
              <section><h3>{c.genre}</h3>
                <div className="fopts">
                  {chip(draft.genre === null, c.anyGenre, () => setDraft({ ...draft, genre: null }), "g0")}
                  {genres.map((g) => { const v = g.ids.join("."); return chip(draft.genre === v, g.name, () => setDraft({ ...draft, genre: v }), v); })}
                </div></section>
            </div>
            <div className="sheet-foot">
              <button className="btn soft" onClick={() => setDraft({ ...draft, genre: null, prem: false })}>{c.reset}</button>
              <button className="btn" onClick={() => { setOpen(false); go(draft); }}>{c.show}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
