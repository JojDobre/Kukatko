"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useI18n } from "../I18n";
import { X } from "../icons";

/** Riadok v zozname nastavení. S `href` je to odkaz, inak otvorí panel s obsahom (children). */
export default function ProfileRow({ icon, color, title, value, href, children, initialOpen = false, danger = false }: {
  icon: React.ReactNode; color: string; title: string; value?: React.ReactNode; href?: string;
  children?: React.ReactNode; initialOpen?: boolean; danger?: boolean;
}) {
  const { d } = useI18n();
  const [open, setOpen] = useState(initialOpen);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [open]);
  const inner = (
    <>
      <span className="pf-ic" style={{ background: color }}>{icon}</span>
      <b className={danger ? "pf-danger" : ""}>{title}</b>
      {value != null && <span className="pf-val">{value}</span>}
      <span className="pf-chev" aria-hidden="true">›</span>
    </>
  );
  if (href) return <Link href={href} className="pf-row">{inner}</Link>;
  return (
    <>
      <button className="pf-row" aria-haspopup="dialog" onClick={() => setOpen(true)}>{inner}</button>
      {open && (
        <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="sheet sheet-sm psheet">
            <div className="sheet-head"><h2>{title}</h2><button className="round sm" onClick={() => setOpen(false)} aria-label={d.common.close}><X /></button></div>
            <div className="sheet-body">{children}</div>
          </div>
        </div>
      )}
    </>
  );
}

/** Aktuálny vzhľad (je uložený len v prehliadači). */
export function ThemeValue() {
  const { d } = useI18n();
  const [t, setT] = useState<string | null>(null);
  useEffect(() => {
    const read = () => { try { setT(localStorage.getItem("theme") || "system"); } catch { setT("system"); } };
    read();
    const id = setInterval(read, 1000);
    return () => clearInterval(id);
  }, []);
  if (!t) return null;
  return <>{t === "light" ? d.profile.themeLight : t === "dark" ? d.profile.themeDark : d.profile.themeSystem}</>;
}
