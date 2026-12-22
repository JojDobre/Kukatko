"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useI18n } from "../I18n";
import { toast } from "../toast";
import { pl } from "./api";

/** Nový playlist: názov a meno, pod ktorým ťa uvidia ostatní. Vie rovno pridať titul alebo celú sériu. */
export function CreateForm({ nick, titleId, sagaId, onDone }: { nick: string; titleId?: number; sagaId?: string; onDone?: (id: number, name: string) => void }) {
  const { d, href } = useI18n();
  const t = d.pl;
  const router = useRouter();
  const [name, setName] = useState("");
  const [who, setWho] = useState(nick);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await pl<{ id: number }>("create", { name, nick: who, titleId });
    if (r.id && sagaId) await pl("addSaga", { id: r.id, sagaId });
    setBusy(false);
    if (!r.id) return toast(r.error === "limit" ? t.limit : d.follow.saveError);
    if (onDone) onDone(r.id, name.trim());
    else router.push(href(`/playlist/${r.id}`));
  }
  return (
    <form className="plf" onSubmit={submit}>
      <label><span>{t.nameLabel}</span><input className="inp" value={name} onChange={(e) => setName(e.target.value)} placeholder={t.namePh} maxLength={60} required /></label>
      <label><span>{t.nick}</span><input className="inp" value={who} onChange={(e) => setWho(e.target.value)} placeholder={t.nickPh} maxLength={24} required autoComplete="given-name" /><small className="muted">{d.pl.privacy}</small></label>
      <button className="btn wide" disabled={busy || !name.trim() || !who.trim()}>{t.create}</button>
    </form>
  );
}

/** Kód od kamaráta → náhľad pozvánky. */
export function CodeForm() {
  const { d, href } = useI18n();
  const router = useRouter();
  const [v, setV] = useState("");
  const code = v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  return (
    <form className="tg-joinrow" onSubmit={(e) => { e.preventDefault(); if (code.length === 8) router.push(href(`/playlists?code=${code}`)); }}>
      <input className="inp mono" value={code} onChange={(e) => setV(e.target.value)} placeholder={d.pl.codePh} aria-label={d.pl.haveCode} autoCapitalize="characters" autoComplete="off" spellCheck={false} />
      <button className="btn" disabled={code.length !== 8}>{d.pl.next}</button>
    </form>
  );
}

/** Prijatie pozvánky. */
export function JoinForm({ code, nick }: { code: string; nick: string }) {
  const { d, href } = useI18n();
  const router = useRouter();
  const [who, setWho] = useState(nick);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await pl<{ id: number }>("join", { code, nick: who });
    setBusy(false);
    if (!r.id) return toast(r.error === "limit" ? d.pl.limit : d.follow.saveError);
    router.replace(href(`/playlist/${r.id}`));
  }
  return (
    <form className="plf" onSubmit={submit}>
      <label><span>{d.pl.nick}</span><input className="inp" value={who} onChange={(e) => setWho(e.target.value)} placeholder={d.pl.nickPh} maxLength={24} required autoComplete="given-name" /><small className="muted">{d.pl.privacy}</small></label>
      <button className="btn wide" disabled={busy || !who.trim()}>{d.pl.join}</button>
    </form>
  );
}
