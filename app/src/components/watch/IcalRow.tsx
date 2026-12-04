"use client";
import { useState } from "react";
import { useI18n } from "../I18n";
import { toast } from "../toast";
import { Phone } from "../icons";

/** Sledujem → Nástroje: kalendár v telefóne (odkazy sa vytvoria až po ťuknutí). */
export default function IcalRow() {
  const { d } = useI18n();
  const [links, setLinks] = useState<{ https: string; webcal: string } | null>(null);
  async function load() {
    if (links) return setLinks(null);
    const r = await fetch("/api/ical", { method: "POST" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (r) setLinks(r); else toast(d.follow.saveError);
  }
  return (
    <div className="wl-tool">
      <button className="wl-trow" onClick={load} aria-expanded={!!links}>
        <span className="wl-tic"><Phone /></span>
        <span className="wl-tt"><b>{d.watchlist.icalTitle}</b><small>{d.watchlist.icalSub}</small></span>
        <span className="wl-chev" aria-hidden="true">›</span>
      </button>
      {links && (
        <div className="wl-ical">
          <a className="btn" href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(links.webcal)}`} target="_blank" rel="noopener">{d.ical.google}</a>
          <a className="btn soft" href={links.webcal}>{d.ical.apple}</a>
          <button className="btn soft" onClick={async () => { try { await navigator.clipboard.writeText(links.https); toast(d.together.copied); } catch { toast(links.https); } }}>{d.ical.copy}</button>
        </div>
      )}
    </div>
  );
}
