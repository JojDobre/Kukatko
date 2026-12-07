"use client";
import { useState } from "react";
import { useI18n } from "../I18n";
import { disablePush } from "../push-client";
import { toast } from "../toast";

/** Trvalé zmazanie účtu a všetkých údajov (Google Play to vyžaduje priamo v appke). */
export default function DeleteData({ premium }: { premium: boolean }) {
  const { d } = useI18n();
  const a = d.account;
  const [busy, setBusy] = useState(false);
  async function go() {
    if (!confirm(a.deleteConfirm)) return;
    setBusy(true);
    try { await disablePush(); } catch {}
    const r = await fetch("/api/account/delete", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: true }),
    }).catch(() => null);
    if (!r?.ok) { setBusy(false); return toast(d.follow.saveError); }
    try { localStorage.clear(); } catch {}
    toast(a.deleteDone);
    location.reload();
  }
  return (
    <div className="pf-logout">
      <p className="muted">{a.deleteText}</p>
      {premium && <p className="muted">{a.deletePremium}</p>}
      <button className="btn soft danger" disabled={busy} onClick={go}>{a.deleteBtn}</button>
    </div>
  );
}
