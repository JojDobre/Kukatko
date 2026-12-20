"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Search, X } from "./icons";
import { useI18n } from "./I18n";

const KEY = "kuk.recent";
const EV = "kuk-recent";
function readRecent(): string[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 6) : []; } catch { return []; }
}
function saveRecent(q: string) {
  const t = q.trim();
  if (t.length < 2) return;
  const low = t.toLowerCase();
  // „dar“ → „dark“ nahradí predchádzajúci rozpísaný tvar.
  const list = [t, ...readRecent().filter((x) => { const l = x.toLowerCase(); return l !== low && !low.startsWith(l) && !l.startsWith(low); })].slice(0, 6);
  try { localStorage.setItem(KEY, JSON.stringify(list)); window.dispatchEvent(new Event(EV)); } catch {}
}

/** Vyhľadávacie pole: lupa, text, krížik na vymazanie. */
export default function SearchBox({ initial }: { initial: string }) {
  const [q, setQ] = useState(initial);
  const [, start] = useTransition();
  const router = useRouter();
  const { d, href } = useI18n();
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  const s = useRef<ReturnType<typeof setTimeout>>(undefined);
  const input = useRef<HTMLInputElement>(null);
  // Text z adresy prevezmeme len vtedy, keď užívateľ práve nepíše (inak by oneskorená odpoveď
  // prepísala, čo medzitým dopísal).
  useEffect(() => { if (document.activeElement !== input.current) setQ(initial); }, [initial]);
  useEffect(() => {
    clearTimeout(s.current);
    s.current = setTimeout(() => saveRecent(q), 1500);
    if (q === initial) return () => clearTimeout(s.current);
    clearTimeout(t.current);
    const base = href("/search");
    t.current = setTimeout(() => start(() => router.replace(q.trim() ? `${base}?q=${encodeURIComponent(q.trim())}` : base, { scroll: false })), 300);
    return () => { clearTimeout(t.current); clearTimeout(s.current); };
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <form className="search sbox" role="search" action={href("/search")} onSubmit={(e) => { e.preventDefault(); saveRecent(q); input.current?.blur(); }}>
      <label htmlFor="q" style={{ display: "flex" }}><Search /><span hidden>{d.search.title}</span></label>
      <input ref={input} id="q" name="q" type="search" placeholder={d.search.placeholder} autoComplete="off" autoFocus={!initial} value={q} onChange={(e) => setQ(e.target.value)} />
      {q && <button type="button" className="sclear" aria-label={d.search.clear} onClick={() => { setQ(""); input.current?.focus(); }}><X /></button>}
    </form>
  );
}

/** Nedávne hľadania z tohto zariadenia (len v prehliadači). */
export function RecentSearches() {
  const { d, href } = useI18n();
  const [list, setList] = useState<string[]>([]);
  useEffect(() => {
    const up = () => setList(readRecent());
    up();
    window.addEventListener(EV, up);
    return () => window.removeEventListener(EV, up);
  }, []);
  if (!list.length) return null;
  const clear = () => { try { localStorage.removeItem(KEY); } catch {} setList([]); };
  return (
    <section className="tile w4 srecent">
      <div className="sh sm"><span className="lbl">{d.search.recent}</span><button className="slink" onClick={clear}>{d.search.clearRecent}</button></div>
      <div className="srecent-l">
        {list.map((x) => <Link key={x} href={`${href("/search")}?q=${encodeURIComponent(x)}`} className="qchip">{x}</Link>)}
      </div>
    </section>
  );
}
