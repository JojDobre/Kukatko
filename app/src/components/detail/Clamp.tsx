"use client";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../I18n";

/** Dlhý text skrátený na pár riadkov s tlačidlom „Čítať viac“. */
export default function Clamp({ text, lines = 4, className = "prose" }: { text: string; lines?: number; className?: string }) {
  const { d } = useI18n();
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => { const el = ref.current; if (el) setLong(el.scrollHeight > el.clientHeight + 2); }, [text]);
  return (
    <>
      <p ref={ref} className={`${className} clamp`} style={open ? undefined : { WebkitLineClamp: lines }} data-open={open}>{text}</p>
      {(long || open) && <button className="more" onClick={() => setOpen(!open)}>{open ? d.dt.readLess : d.dt.readMore}</button>}
    </>
  );
}

/** Text skrytý kvôli spoilerom (recenzie epizódy, ktorú si ešte nevidel). */
export function Spoiler({ children }: { children: React.ReactNode }) {
  const { d } = useI18n();
  const [shown, setShown] = useState(false);
  if (shown) return <>{children}</>;
  return (
    <div className="spoil">
      <div className="spoil-in" aria-hidden="true">{children}</div>
      <div className="spoil-cover"><span>{d.dt.spoiler}</span><button className="btn soft" onClick={() => setShown(true)}>{d.dt.show}</button></div>
    </div>
  );
}
