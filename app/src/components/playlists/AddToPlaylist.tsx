"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useI18n } from "../I18n";
import { toast } from "../toast";
import { Check, ListPlus, Plus } from "../icons";
import Sheet from "../Sheet";
import { CreateForm } from "./PlaylistForms";
import { pl } from "./api";

type L = { id: number; name: string; items: number; has: boolean; can: boolean };

/** Tlačidlo „Do playlistu“: titul alebo celá séria. */
export default function AddToPlaylist({ titleId, sagaId, nick = "", label }: { titleId?: number; sagaId?: string; nick?: string; label?: string }) {
  const { d, fmt, plural } = useI18n();
  const t = d.pl;
  const router = useRouter();
  const [, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [lists, setLists] = useState<L[] | null>(null);
  const [create, setCreate] = useState(false);

  async function show() {
    setOpen(true); setCreate(false); setLists(null);
    // Pri sérii nás zaujíma len zoznam playlistov, stav titulu nie.
    const r = await fetch(`/api/playlists?title=${titleId ?? 0}`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    if (!r) { setOpen(false); return toast(d.follow.saveError); }
    setLists(sagaId ? r.lists.map((l: L) => ({ ...l, has: false })) : r.lists);
  }
  async function pick(l: L) {
    if (sagaId) {
      const r = await pl<{ added: number }>("addSaga", { id: l.id, sagaId });
      if (r.error) return toast(r.error === "limit" ? t.limit : d.follow.saveError);
      toast(r.added ? plural(d.saga.addedN, r.added) : d.saga.addedNone);
      setOpen(false);
    } else {
      setLists((x) => x!.map((y) => (y.id === l.id ? { ...y, has: !l.has, items: y.items + (l.has ? -1 : 1) } : y)));
      const r = await pl(l.has ? "remove" : "add", { id: l.id, titleId });
      if (r.error) {
        setLists((x) => x!.map((y) => (y.id === l.id ? l : y)));
        return toast(r.error === "limit" ? t.limit : r.error === "forbidden" && !l.has ? t.locked : d.follow.saveError);
      }
      toast(fmt(l.has ? t.removed : t.added, { name: l.name }));
    }
    start(() => router.refresh());
  }
  return (
    <>
      <button className="btn soft" onClick={show} aria-haspopup="dialog"><ListPlus />{label ?? t.addTo}</button>
      {open && (
        <Sheet title={t.addToTitle} onClose={() => setOpen(false)}>
          {!lists ? <p className="muted">…</p> : create || !lists.length ? (
            <CreateForm nick={nick} titleId={titleId} sagaId={sagaId} onDone={(_, name) => { setOpen(false); toast(fmt(t.added, { name })); start(() => router.refresh()); }} />
          ) : (
            <div className="plpick">
              {lists.map((l) => (
                <button key={l.id} className="plpick-r" onClick={() => pick(l)} disabled={!l.can && !l.has} aria-pressed={sagaId ? undefined : l.has}>
                  <span><b>{l.name}</b><small className="muted">{l.can ? plural(t.titles, l.items) : t.locked}</small></span>
                  <i className={l.has ? "on" : ""}>{l.has ? <Check /> : <Plus />}</i>
                </button>
              ))}
              <button className="btn soft wide" onClick={() => setCreate(true)}><Plus />{t.newList}</button>
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}
