"use client";
import { useEffect, useRef } from "react";
import { useI18n } from "./I18n";
import { X } from "./icons";

/** Panel zdola (na počítači okno v strede). Zavrie ho Escape, krížik aj ťuknutie vedľa. */
export default function Sheet({ title, onClose, children, foot }: { title: string; onClose: () => void; children: React.ReactNode; foot?: React.ReactNode }) {
  const { d } = useI18n();
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close.current(); };
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, []);
  return (
    <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet sheet-sm psheet">
        <div className="sheet-head"><h2>{title}</h2><button className="round sm" onClick={onClose} aria-label={d.common.close}><X /></button></div>
        <div className="sheet-body">{children}</div>
        {foot && <div className="sheet-foot">{foot}</div>}
      </div>
    </div>
  );
}
