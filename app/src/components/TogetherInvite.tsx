"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useI18n } from "./I18n";
import { toast } from "./toast";
import { Copy, Share, Users } from "./icons";

/** Pozvánka „Pozerajte spolu“: vlastný kód na zdieľanie a pole na kód od kamaráta. */
export default function TogetherInvite({ waiting = false }: { waiting?: boolean }) {
  const { d, href } = useI18n();
  const t = d.together;
  const router = useRouter();
  const [res, setRes] = useState<{ code: string; url: string } | null>(null);
  const [err, setErr] = useState(false);
  const [input, setInput] = useState("");

  useEffect(() => {
    fetch("/api/together", { method: "POST" }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
      .then((r) => (r?.code ? setRes(r) : setErr(true)));
  }, []);

  async function share() {
    if (!res) return;
    if (navigator.share) { try { await navigator.share({ title: t.title, text: `${t.codeLabel}: ${res.code}`, url: res.url }); return; } catch { /* zrušené */ } }
    copy();
  }
  async function copy() {
    if (!res) return;
    try { await navigator.clipboard.writeText(res.url); toast(t.copied); } catch { toast(res.url); }
  }
  const clean = input.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  function connect(e: React.FormEvent) {
    e.preventDefault();
    if (clean.length >= 6) router.push(href(`/together?code=${clean}`));
  }

  return (
    <>
      <div className="tile w4 tg-invite">
        <div className="tg-intro">
          <span className="tg-pair" aria-hidden="true"><span className="tg-av me">{t.you}</span><span className="tg-av empty"><Users /></span></span>
          <span><h1>{t.inviteTitle}</h1><p className="muted">{t.intro}</p></span>
        </div>
        <div className="tg-code" aria-label={t.codeLabel} aria-live="polite">
          {(res?.code ?? "········").split("").map((ch, i) => <b key={i} className={res ? "" : "ph"}>{ch}</b>)}
        </div>
        {err && <p className="errbox">{d.follow.saveError}</p>}
        <small className="muted tg-valid">{waiting ? t.waiting : t.validCode}</small>
        <div className="tg-acts">
          <button className="btn" onClick={share} disabled={!res}><Share />{t.send}</button>
          <button className="round" onClick={copy} disabled={!res} aria-label={t.copy}><Copy /></button>
        </div>
      </div>
      <form className="tile w4 tg-join" onSubmit={connect}>
        <div><h2>{t.haveCode}</h2><p className="muted">{t.haveCodeText}</p></div>
        <div className="tg-joinrow">
          <input className="inp mono" value={clean} onChange={(e) => setInput(e.target.value)} placeholder={t.codePh}
            aria-label={t.haveCode} autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={8} />
          <button className="btn" disabled={clean.length < 6}>{t.connect}</button>
        </div>
      </form>
      <div className="tile w4 tg-how">
        <div className="lbl"><span>{t.how}</span></div>
        <ol>{[t.step1, t.step2, t.step3].map((s, i) => <li key={i}><b>{i + 1}</b><span>{s}</span></li>)}</ol>
      </div>
    </>
  );
}
