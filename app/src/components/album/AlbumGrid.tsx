"use client";
import Link from "next/link";
import { useState } from "react";
import type { AlbumCard } from "@/lib/album";
import { fmtDate, img } from "@/lib/format";
import { titleHref } from "@/lib/links";
import { RARITIES, type Rarity } from "@/lib/rarity";
import { useI18n } from "../I18n";
import { Fallback } from "../Poster";

const STEP = 60;

/** Karty v albume: filter podľa vzácnosti, ťuknutím sa karta otočí. */
export default function AlbumGrid({ cards }: { cards: AlbumCard[] }) {
  const { d, lang, fmt } = useI18n();
  const t = d.album;
  const [f, setF] = useState<Rarity | null>(null);
  const [n, setN] = useState(STEP);
  const [flip, setFlip] = useState<number | null>(null);
  const count = (r: Rarity) => cards.reduce((a, c) => a + (c.rarity === r ? 1 : 0), 0);
  const rows = f ? cards.filter((c) => c.rarity === f) : cards;
  const nf = new Intl.NumberFormat(lang);
  return (
    <>
      <div className="chips">
        <button className={`chip${!f ? " on" : ""}`} aria-pressed={!f} onClick={() => { setF(null); setN(STEP); }}>{t.all} <span className="mono">{cards.length}</span></button>
        {RARITIES.map((r) => (
          <button key={r} className={`chip${f === r ? " on" : ""}`} aria-pressed={f === r} onClick={() => { setF(f === r ? null : r); setN(STEP); }}><i className={`rdot r-${r}`} />{t.rar[r]} <span className="mono">{count(r)}</span></button>
        ))}
      </div>
      {!rows.length && <p className="empty">{t.none}</p>}
      <div className="algrid">
        {rows.slice(0, n).map((c) => {
          const on = flip === c.id;
          return (
            <div key={c.id} className={`alc r-${c.rarity}${on ? " flip" : ""}`}>
              <button className="alc-hit" aria-label={fmt(t.flip, { name: c.name })} aria-pressed={on} onClick={() => setFlip(on ? null : c.id)} />
              <div className="alc-in">
                <div className="alc-f" aria-hidden={on}>
                  <span className="alc-img"><Fallback id={c.id} />{c.poster && <img src={img(c.poster, "w342")!} alt="" loading="lazy" decoding="async" />}</span>
                  <b>{c.name}</b><small>{t.rar[c.rarity]}</small>
                </div>
                <div className="alc-b" aria-hidden={!on}>
                  <b>{c.name}</b>
                  <span className="alc-r">{t.rar[c.rarity]}</span>
                  <dl><dt>{t.votes}</dt><dd className="mono">{nf.format(c.votes)}</dd><dt>{t.earned}</dt><dd className="mono">{fmtDate(c.at, lang, { day: "numeric", month: "numeric", year: "numeric" })}</dd></dl>
                  <Link prefetch={false} tabIndex={on ? 0 : -1} className="alc-go" href={titleHref(lang, c)}>{t.open}</Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {rows.length > n && <button className="btn soft wide" onClick={() => setN(n + STEP)}>{t.more}</button>}
    </>
  );
}
