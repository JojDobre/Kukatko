"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { NewCard } from "@/lib/album";
import { img } from "@/lib/format";
import { useI18n } from "./I18n";

export default function Toaster() {
  const { d, href } = useI18n();
  const [msg, setMsg] = useState("");
  const [on, setOn] = useState(false);
  const [card, setCard] = useState<NewCard | null>(null);
  const [cardOn, setCardOn] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  const tc = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const h = (e: Event) => {
      setMsg((e as CustomEvent<string>).detail);
      setOn(true);
      clearTimeout(t.current);
      t.current = setTimeout(() => setOn(false), 2200);
    };
    const c = (e: Event) => {
      setCard((e as CustomEvent<NewCard>).detail);
      setCardOn(true);
      clearTimeout(tc.current);
      tc.current = setTimeout(() => setCardOn(false), 4500);
    };
    window.addEventListener("kuk:toast", h);
    window.addEventListener("kuk:card", c);
    return () => { window.removeEventListener("kuk:toast", h); window.removeEventListener("kuk:card", c); };
  }, []);
  return (
    <>
      <div className={`toast${on ? " on" : ""}`} role="status" aria-live="polite">{msg}</div>
      <div role="status" aria-live="polite">
        {card && (
          <Link href={href("/album")} className={`cardtoast r-${card.rarity}${cardOn ? " on" : ""}`} tabIndex={cardOn ? 0 : -1} aria-hidden={!cardOn} onClick={() => setCardOn(false)}>
            <span className="ct-img">{card.poster && <img src={img(card.poster, "w92")!} alt="" />}</span>
            <span><small>{d.album.newCard}</small><b>{card.name}</b><em>{d.album.rar[card.rarity]}</em></span>
          </Link>
        )}
      </div>
    </>
  );
}
