"use client";
import { useEffect, useState } from "react";
import { useI18n } from "./I18n";
import { toast } from "./toast";

type Os = "android" | "ios" | "other";

/**
 * Odber kalendára sledovaných seriálov.
 * Google Kalendár v Androide (appka aj mobilný web) nevie pridať kalendár z odkazu a odkaz
 * webcal:// tam bez ďalšej appky nič neurobí. Preto na Androide ponúkame skopírovanie
 * alebo poslanie odkazu a postup cez calendar.google.com v počítači.
 */
export default function IcalBox() {
  const { d } = useI18n();
  const t = d.ical;
  const [links, setLinks] = useState<{ https: string; webcal: string } | null>(null);
  const [os, setOs] = useState<Os>("other");
  useEffect(() => {
    const ua = navigator.userAgent;
    setOs(/Android/i.test(ua) ? "android" : /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "ios" : "other");
  }, []);
  async function load() {
    const r = await fetch("/api/ical", { method: "POST" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (r) setLinks(r); else toast(d.follow.saveError);
  }
  async function copy() {
    if (!links) return;
    try { await navigator.clipboard.writeText(links.https); toast(d.together.copied); } catch { toast(links.https); }
  }
  async function share() {
    if (!links) return;
    try { await navigator.share({ title: t.title, url: links.https }); } catch (e) { if ((e as Error)?.name !== "AbortError") copy(); }
  }
  const google = links && <a className={os === "other" ? "btn" : "btn soft"} href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(links.webcal)}`} target="_blank" rel="noopener">{t.google}</a>;
  const apple = links && <a className={os === "ios" ? "btn" : "btn soft"} href={links.webcal}>{t.apple}</a>;
  const canShare = typeof navigator !== "undefined" && "share" in navigator;
  return (
    <div className="tile w2">
      <div className="lbl"><span>{t.title}</span></div>
      <p className="muted">{t.intro}</p>
      {!links ? <button className="btn" style={{ alignSelf: "flex-start" }} onClick={load}>{t.title}</button> : os === "android" ? (
        <>
          <ol className="ical-steps">{t.androidSteps.map((s, i) => <li key={i}>{s}</li>)}</ol>
          <div className="frow">
            <button className="btn" onClick={copy}>{t.copy}</button>
            {canShare && <button className="btn soft" onClick={share}>{t.share}</button>}
            <a className="btn soft" href={links.webcal}>{t.otherApp}</a>
          </div>
        </>
      ) : (
        <div className="frow">
          {os === "ios" ? <>{apple}{google}</> : <>{google}{apple}</>}
          <button className="btn soft" onClick={copy}>{t.copy}</button>
        </div>
      )}
      {links && <small className="muted">{t.note}</small>}
    </div>
  );
}
