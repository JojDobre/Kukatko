"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useI18n } from "../I18n";
import { toast, watchedDone } from "../toast";
import { Check, EyeOff, Heart, Share } from "../icons";
import FollowButton from "../FollowButton";

async function post(path: string, body: object) {
  const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (r?.ok && path === "/api/watched") void watchedDone(r);
  return !!r?.ok;
}

/** Sklenené tlačidlá v rohu hero: Videné, Nemám záujem, Obľúbené, Upozornenia. */
export default function HeroActions({ titleId, kind, name, seen, canSee, hidden, fav, following, hint }: {
  titleId: number; kind: "tv" | "movie"; name: string; seen: boolean; canSee: boolean; hidden: boolean; fav: boolean; following: boolean; hint: string;
}) {
  const { d } = useI18n();
  const [s, setS] = useState(seen);
  const [h, setH] = useState(hidden);
  const [f, setF] = useState(fav);
  const [, start] = useTransition();
  const router = useRouter();
  const refresh = () => start(() => router.refresh());

  async function toggle(cur: boolean, set: (v: boolean) => void, path: string, body: object, on: string, off: string) {
    const next = !cur; set(next);
    if (!(await post(path, { titleId, on: next, ...body }))) { set(cur); return toast(d.follow.saveError); }
    toast(next ? on : off); refresh();
  }
  return (
    <div className="hacts">
      {canSee && (
        <button className="gbtn" aria-pressed={s} aria-label={d.dt.seen} title={d.dt.seen}
          onClick={() => toggle(s, setS, "/api/watched", kind === "movie" ? { season: 0 } : { all: true }, d.dt.seenOn, d.dt.seenOff)}><Check /></button>
      )}
      <button className="gbtn" aria-pressed={h} aria-label={d.dt.notInterested} title={d.dt.notInterested}
        onClick={() => toggle(h, setH, "/api/hidden", {}, d.hidden.done, d.hidden.undo)}><EyeOff /></button>
      <button className="gbtn" aria-pressed={f} aria-label={d.dt.favorite} title={d.dt.favorite}
        onClick={() => toggle(f, setF, "/api/favorite", {}, d.dt.favOn, d.dt.favOff)}><Heart /></button>
      <FollowButton titleId={titleId} name={name} initial={following} variant="glass" hint={hint} kind={kind} />
    </div>
  );
}

/** Zdieľanie stránky (systémové menu, inak skopírovanie odkazu). */
export function ShareBtn({ title, cls = "gbtn" }: { title: string; cls?: string }) {
  const { d } = useI18n();
  async function share() {
    const url = location.href.split("?")[0];
    try {
      if (navigator.share) return await navigator.share({ title, url });
      await navigator.clipboard.writeText(url);
      toast(d.dt.copied);
    } catch { /* zrušené */ }
  }
  return <button className={cls} aria-label={d.dt.share} title={d.dt.share} onClick={share}><Share /></button>;
}

/** Karta Epizódy: priebeh a „Označiť všetko ako pozreté“ (vydané epizódy). */
export function WatchProgress({ titleId, watched, aired }: { titleId: number; watched: number; aired: number }) {
  const { d } = useI18n();
  const [busy, setBusy] = useState(false);
  const [, start] = useTransition();
  const router = useRouter();
  const all = watched >= aired;
  async function markAll() {
    setBusy(true);
    const ok = await post("/api/watched", { titleId, all: true, on: !all });
    setBusy(false);
    if (!ok) return toast(d.follow.saveError);
    toast(all ? d.dt.seenOff : d.dt.seenOn);
    start(() => router.refresh());
  }
  return (
    <div className="wprog">
      <div className="wprog-t">
        <b>{d.dt.watchedOf.replace("{w}", String(watched)).replace("{t}", String(aired))}</b>
      </div>
      <button className={`btn soft${all ? " on" : ""}`} aria-pressed={all} disabled={busy} onClick={markAll}><Check />{all ? d.dt.seen : d.dt.markAll}</button>
    </div>
  );
}
