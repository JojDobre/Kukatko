"use client";
import { useState } from "react";
import { useI18n } from "../I18n";
import { disablePush } from "../push-client";
import { toast } from "../toast";

/** Odhlásenie: vypne push v tomto prehliadači a začne s prázdnym zariadením. */
export default function Logout() {
  const { d } = useI18n();
  const a = d.account;
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true);
    try { await disablePush(); } catch {}
    const r = await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    if (!r?.ok) { setBusy(false); return toast(d.follow.saveError); }
    try { localStorage.removeItem("kuk.recent"); } catch {}
    location.reload();
  }
  return (
    <div className="pf-logout">
      <p className="muted">{a.logoutText}</p>
      <button className="btn soft danger" disabled={busy} onClick={go}>{a.logout}</button>
    </div>
  );
}
