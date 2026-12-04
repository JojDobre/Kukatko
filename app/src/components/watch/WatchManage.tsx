"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useI18n } from "../I18n";
import { toast } from "../toast";
import { Search, X } from "../icons";

export type ManageItem = { id: number; name: string; href: string; poster: string | null; sub: string };
export type ManageTab = "tv" | "movie" | "want" | "hidden";
const API: Record<ManageTab, string> = { tv: "/api/follow", movie: "/api/follow", want: "/api/want", hidden: "/api/hidden" };

/** Sledujem: panel „Čo sledujem“ – odstránenie zo zoznamov a vrátenie skrytých titulov. */
export default function WatchManage({ tab, lists, close }: { tab: ManageTab; lists: Record<ManageTab, ManageItem[]>; close: string }) {
  const { d, fmt } = useI18n();
  const w = d.watchlist;
  const router = useRouter();
  const [, start] = useTransition();
  const [cur, setCur] = useState<ManageTab>(tab);
  const [q, setQ] = useState("");
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [changed, setChanged] = useState(false);

  const shut = () => start(() => { router.replace(close, { scroll: false }); if (changed) router.refresh(); });
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") shut(); };
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const tabs: [ManageTab, string][] = [["tv", w.tabTv], ["movie", w.tabMovies], ["want", w.tabWant], ["hidden", w.tabHidden]];
  const alive = (t: ManageTab) => lists[t].filter((i) => !gone.has(`${t}:${i.id}`));
  const items = useMemo(() => {
    const s = q.trim().toLocaleLowerCase();
    return alive(cur).filter((i) => !s || i.name.toLocaleLowerCase().includes(s));
  }, [cur, q, gone, lists]); // eslint-disable-line react-hooks/exhaustive-deps

  async function drop(i: ManageItem) {
    const key = `${cur}:${i.id}`;
    setGone((g) => new Set(g).add(key));
    const r = await fetch(API[cur], { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ titleId: i.id, on: false }) }).catch(() => null);
    if (!r?.ok) { setGone((g) => { const n = new Set(g); n.delete(key); return n; }); return toast(d.follow.saveError); }
    setChanged(true);
    toast(fmt(w.removed, { name: i.name }));
  }

  return (
    <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label={w.manageTitle} onClick={(e) => { if (e.target === e.currentTarget) shut(); }}>
      <div className="sheet wl-sheet">
        <div className="sheet-head"><h2>{w.manageTitle}</h2><button className="round sm" onClick={shut} aria-label={d.common.close}><X /></button></div>
        <div className="sheet-body">
          <div className="wl-seg" role="tablist">
            {tabs.filter(([t]) => t !== "hidden" || lists.hidden.length > 0 || cur === "hidden").map(([t, l]) => (
              <button key={t} role="tab" aria-selected={cur === t} onClick={() => setCur(t)}>{l} <span className="mono">{alive(t).length}</span></button>
            ))}
          </div>
          <label className="wl-search"><Search size={17} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={w.search} /></label>
          {items.length ? (
            <div className="wl-mlist">
              {items.map((i) => (
                <div key={i.id} className="wl-mrow">
                  <Link href={i.href} className="wl-mt">
                    {i.poster ? <img src={i.poster} alt="" loading="lazy" /> : <span className="wl-mph" />}
                    <span><b>{i.name}</b><small>{i.sub}</small></span>
                  </Link>
                  <button className={`wl-rm${cur === "hidden" ? " back" : ""}`} onClick={() => drop(i)}>{cur === "hidden" ? w.restore : w.remove}</button>
                </div>
              ))}
            </div>
          ) : <p className="muted">{w.nothing}</p>}
        </div>
      </div>
    </div>
  );
}
