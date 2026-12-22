"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { PlItem, PlMember } from "@/lib/playlists";
import { img } from "@/lib/format";
import { titleHref } from "@/lib/links";
import { platformStyle } from "@/lib/platforms";
import { pickWeighted } from "@/lib/tonight";
import { useI18n } from "../I18n";
import { toast } from "../toast";
import { Dice, Plus, Search, Share, Sliders, Trash, Up, Users } from "../icons";
import { Fallback } from "../Poster";
import Sheet from "../Sheet";
import { pl } from "./api";

type Data = { id: number; name: string; code: string; members_add: boolean; members: PlMember[]; items: PlItem[]; me: { id: number; owner: boolean } };
type Hit = { id: number; kind: "tv" | "movie"; name: string; year: number | null; poster_path: string | null };
const COLORS = ["#FF5A1F", "#5B2BE0", "#16A361", "#1399C6", "#C2337E", "#B7791F", "#1A3FA0", "#9B2C55"];

export function MemberAv({ m, i }: { m: { name: string; picture?: string | null }; i: number }) {
  return m.picture
    ? <span className="plav"><img src={m.picture} alt="" referrerPolicy="no-referrer" /></span>
    : <span className="plav" style={{ background: COLORS[i % COLORS.length] }}>{m.name.slice(0, 1).toUpperCase()}</span>;
}

/** Spoločný playlist: hlasovanie, pridávanie, výber na večer, členovia. */
export default function PlaylistBoard({ data }: { data: Data }) {
  const { d, lang, href, fmt, plural } = useI18n();
  const t = d.pl;
  const router = useRouter();
  const [, start] = useTransition();
  const refresh = () => start(() => router.refresh());
  const [items, setItems] = useState(data.items);
  useEffect(() => setItems(data.items), [data.items]);
  const [f, setF] = useState<"all" | "unseen" | "have">("all");
  const [sheet, setSheet] = useState<"add" | "tonight" | "manage" | "invite" | null>(null);
  const canAdd = data.me.owner || data.members_add;
  const mem = useMemo(() => new Map(data.members.map((m, i) => [m.id, { ...m, i }])), [data.members]);
  const names = (ids: number[]) => ids.length === data.members.length && ids.length > 1 ? t.everyone : ids.map((x) => (x === data.me.id ? t.you : mem.get(x)?.name)).filter(Boolean).join(", ");
  const shown = items.filter((i) => f === "all" || (f === "unseen" ? !i.seen.length : i.have.length > 0));
  const fail = (e?: string) => toast(e === "limit" ? t.limit : e === "forbidden" ? t.locked : d.follow.saveError);

  async function vote(i: PlItem) {
    const on = !i.voted;
    setItems((x) => x.map((y) => (y.id === i.id ? { ...y, voted: on, votes: y.votes + (on ? 1 : -1) } : y)));
    const r = await pl("vote", { id: data.id, titleId: i.id, on });
    if (r.error) { setItems((x) => x.map((y) => (y.id === i.id ? i : y))); return fail(); }
    refresh();
  }
  async function drop(i: PlItem) {
    setItems((x) => x.filter((y) => y.id !== i.id));
    const r = await pl("remove", { id: data.id, titleId: i.id });
    if (r.error) { setItems(data.items); return fail(r.error); }
    toast(fmt(t.removed, { name: data.name })); refresh();
  }

  return (
    <>
      <section className="tile w4 plh">
        <h1>{data.name}</h1>
        <div className="plh-m">
          <button className="plavs" onClick={() => setSheet("manage")} aria-label={t.manage}>{data.members.slice(0, 5).map((m, i) => <MemberAv key={m.id} m={m} i={i} />)}</button>
          <small className="muted">{plural(t.members, data.members.length)} · {plural(t.titles, items.length)}</small>
        </div>
        <div className="plh-a">
          <button className="btn" onClick={() => setSheet("tonight")} disabled={!items.length}><Dice />{t.tonight}</button>
          <button className="btn soft" onClick={() => setSheet("invite")}><Users />{t.invite}</button>
          <button className="round" onClick={() => setSheet("manage")} aria-label={t.manage} title={t.manage}><Sliders /></button>
        </div>
      </section>

      <section className="tile w4">
        <div className="cathead">
          <div className="chips">
            {([["all", t.fAll], ["unseen", t.fUnseen], ["have", t.fHave]] as const).map(([k, l]) => <button key={k} className={`chip${f === k ? " on" : ""}`} aria-pressed={f === k} onClick={() => setF(k)}>{l}</button>)}
          </div>
          {canAdd ? <button className="btn soft" onClick={() => setSheet("add")}><Plus />{t.add}</button> : <small className="muted">{t.locked}</small>}
        </div>
        {!shown.length ? <p className="empty">{items.length ? t.nothing : t.emptyList}</p> : (
          <ul className="trows">
            {shown.map((i) => (
              <li key={i.id} className="trow">
                <Link prefetch={false} href={titleHref(lang, i)} className="trow-th" aria-hidden="true" tabIndex={-1}>
                  <Fallback id={i.id} />{i.poster_path && <img src={img(i.poster_path, "w185")!} alt="" loading="lazy" />}
                </Link>
                <span className="trow-info">
                  <Link prefetch={false} href={titleHref(lang, i)} className="trow-name">{i.name}</Link>
                  <span className="trow-meta">{[i.kind === "movie" ? d.common.movie : d.common.tv, i.year, i.by && mem.has(i.by) ? fmt(t.by, { name: i.by === data.me.id ? t.you : mem.get(i.by)!.name }) : null].filter(Boolean).join(" · ")}</span>
                  <span className="pli">
                    {i.providers.filter((p) => p.type !== "buy" && p.type !== "rent").slice(0, 3).map((p) => { const s = platformStyle(p.name); return <span key={p.id} className="pl" style={{ background: s.color }} title={p.name}>{s.short}</span>; })}
                    <small className={i.have.length ? "ok" : "muted"}>{i.have.length ? fmt(t.haveBy, { names: names(i.have) }) : t.nobody}</small>
                  </span>
                  {i.seen.length > 0 && <small className="muted">{fmt(t.seenBy, { names: names(i.seen) })}</small>}
                </span>
                {(data.me.owner || i.by === data.me.id) && <button className="pldel" onClick={() => drop(i)} aria-label={`${t.remove}: ${i.name}`} title={t.remove}><Trash /></button>}
                <button className="plvote" aria-pressed={i.voted} onClick={() => vote(i)} aria-label={`${i.voted ? t.voteOff : t.vote}: ${i.name}`} title={i.voted ? t.voteOff : t.vote}><Up /><b className="mono">{i.votes}</b></button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {sheet === "add" && <AddSheet id={data.id} have={new Set(items.map((i) => i.id))} name={data.name} close={() => setSheet(null)} onAdded={refresh} />}
      {sheet === "tonight" && <Tonight items={items} close={() => setSheet(null)} names={names} />}
      {sheet === "invite" && <Invite id={data.id} code={data.code} name={data.name} close={() => setSheet(null)} />}
      {sheet === "manage" && <Manage data={data} close={() => setSheet(null)} refresh={refresh} left={() => router.replace(href("/playlists"))} />}
    </>
  );
}

function AddSheet({ id, have, name, close, onAdded }: { id: number; have: Set<number>; name: string; close: () => void; onAdded: () => void }) {
  const { d, fmt } = useI18n();
  const t = d.pl;
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Hit[] | null>(null);
  const [got, setGot] = useState(have);
  const run = useRef(0);
  useEffect(() => {
    const s = q.trim();
    const n = ++run.current;
    if (s.length < 2) { setRows(null); return; }
    const to = setTimeout(async () => {
      const r = await fetch(`/api/titles?q=${encodeURIComponent(s)}`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
      if (n === run.current) setRows(r?.rows ?? []);
    }, 300);
    return () => clearTimeout(to);
  }, [q]);
  async function add(h: Hit) {
    setGot((g) => new Set(g).add(h.id));
    const r = await pl("add", { id, titleId: h.id });
    if (r.error) { setGot((g) => { const x = new Set(g); x.delete(h.id); return x; }); return toast(r.error === "limit" ? t.limit : d.follow.saveError); }
    toast(fmt(t.added, { name })); onAdded();
  }
  return (
    <Sheet title={t.add} onClose={close}>
      <label className="wl-search"><Search size={17} /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.searchPh} aria-label={t.searchPh} /></label>
      <div className="plpick pladd">
        {rows?.map((h) => (
          <button key={h.id} className="plpick-r" disabled={got.has(h.id)} onClick={() => add(h)}>
            <span className="trow-th"><Fallback id={h.id} />{h.poster_path && <img src={img(h.poster_path, "w185")!} alt="" />}</span>
            <span><b>{h.name}</b><small className="muted">{[h.kind === "movie" ? d.common.movie : d.common.tv, h.year].filter(Boolean).join(" · ")}</small></span>
            <i className={got.has(h.id) ? "on" : ""}>{got.has(h.id) ? "✓" : <Plus />}</i>
          </button>
        ))}
        {rows && !rows.length && <p className="muted">{d.catalog.empty}</p>}
      </div>
    </Sheet>
  );
}

function Tonight({ items, close, names }: { items: PlItem[]; close: () => void; names: (ids: number[]) => string }) {
  const { d, lang, fmt } = useI18n();
  const t = d.pl;
  const pool = useMemo(() => items.filter((i) => !i.seen.length && i.have.length > 0), [items]);
  const [cur, setCur] = useState<PlItem | null>(null);
  const [spin, setSpin] = useState(true);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!pool.length) return;
    const last = cur?.id;
    const win = pickWeighted(pool, last);
    if (pool.length === 1 || matchMedia("(prefers-reduced-motion:reduce)").matches) { setCur(win); setSpin(false); return; }
    setSpin(true);
    let k = 0, to: ReturnType<typeof setTimeout>;
    const step = () => {
      if (++k > 9) { setCur(win); setSpin(false); return; }
      setCur(pool[Math.floor(Math.random() * pool.length)]);
      to = setTimeout(step, 60 + k * 14);
    };
    step();
    return () => clearTimeout(to);
  }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet title={t.tonight} onClose={close} foot={cur && pool.length > 0 ? <>
      {pool.length > 1 && <button className="btn soft" disabled={spin} onClick={() => setN(n + 1)}><Dice />{t.again}</button>}
      <Link className="btn" href={titleHref(lang, cur)}>{t.open}</Link></> : undefined}>
      {!pool.length ? <p className="muted">{t.tonightNone}</p> : cur && (
        <div className={`pltn${spin ? " spin" : ""}`} aria-live="polite">
          <span className="pltn-p"><Fallback id={cur.id} />{cur.poster_path && <img src={img(cur.poster_path, "w342")!} alt="" />}</span>
          <h3>{cur.name}</h3>
          <small className="muted">{[cur.kind === "movie" ? d.common.movie : d.common.tv, cur.year, cur.score != null ? `${cur.score} %` : null].filter(Boolean).join(" · ")}</small>
          <small>{fmt(t.haveBy, { names: names(cur.have) })}</small>
        </div>
      )}
      <small className="muted">{pool.length > 0 && t.tonightText}</small>
    </Sheet>
  );
}

function Invite({ id, code, name, close }: { id: number; code: string; name: string; close: () => void }) {
  const { d } = useI18n();
  const t = d.pl;
  async function send() {
    const r = await pl<{ url: string }>("invite", { id });
    if (!r.url) return toast(d.follow.saveError);
    if (navigator.share) { try { await navigator.share({ title: name, text: `${t.joinTitle}: ${name}`, url: r.url }); return; } catch { return; /* zrušené */ } }
    try { await navigator.clipboard.writeText(r.url); toast(t.copied); } catch { toast(r.url); }
  }
  return (
    <Sheet title={t.invite} onClose={close} foot={<button className="btn wide" onClick={send}><Share />{t.share}</button>}>
      <p className="muted">{t.inviteText}</p>
      <div className="tg-code" aria-label={code}>{code.split("").map((c, i) => <b key={i}>{c}</b>)}</div>
    </Sheet>
  );
}

function Manage({ data, close, refresh, left }: { data: Data; close: () => void; refresh: () => void; left: () => void }) {
  const { d, fmt } = useI18n();
  const t = d.pl;
  const [name, setName] = useState(data.name);
  const [all, setAll] = useState(data.members_add);
  // Potvrdenie nevratných krokov priamo v paneli (systémové okno v appke pôsobí cudzo).
  const [ask, setAsk] = useState<{ text: string; label: string; run: () => Promise<void> } | null>(null);
  const act = async (a: string, b: object, then: () => void) => { const r = await pl(a, { id: data.id, ...b }); if (r.error) return toast(d.follow.saveError); then(); };
  if (ask) return (
    <Sheet title={t.manage} onClose={close} foot={<><button className="btn soft" onClick={() => setAsk(null)}>{d.common.close}</button><button className="btn plred" onClick={ask.run}>{ask.label}</button></>}>
      <p>{ask.text}</p>
    </Sheet>
  );
  return (
    <Sheet title={t.manage} onClose={close}>
      <div className="plmem">
        {data.members.map((m, i) => (
          <div key={m.id}>
            <MemberAv m={m} i={i} />
            <span><b>{m.name}{m.id === data.me.id ? ` (${t.you})` : ""}</b><small className="muted">{[m.owner ? t.owner : null, m.plats ? null : t.noPlats].filter(Boolean).join(" · ")}</small></span>
            {data.me.owner && m.id !== data.me.id && <button className="wl-rm" onClick={() => setAsk({ text: fmt(t.kickAsk, { name: m.name }), label: t.kick, run: () => act("kick", { member: m.id }, () => { close(); refresh(); }) })}>{t.kick}</button>}
          </div>
        ))}
      </div>
      {data.me.owner && (
        <>
          <form className="tg-joinrow" onSubmit={(e) => { e.preventDefault(); void act("settings", { name }, () => { close(); refresh(); }); }}>
            <input className="inp plname" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-label={t.nameLabel} />
            <button className="btn soft" disabled={!name.trim() || name.trim() === data.name}>{t.save}</button>
          </form>
          <label className="plsw"><span><b>{t.membersAdd}</b><small className="muted">{t.membersAddHint}</small></span>
            <input type="checkbox" className="sw" checked={all} onChange={(e) => { const v = e.target.checked; setAll(v); void pl("settings", { id: data.id, membersAdd: v }).then((r) => { if (r.error) { setAll(!v); toast(d.follow.saveError); } else refresh(); }); }} /></label>
        </>
      )}
      <button className="btn soft danger wide" onClick={() => setAsk({ text: t.leaveAsk, label: t.leave, run: () => act("leave", {}, left) })}>{t.leave}</button>
      {data.me.owner && <button className="btn soft danger wide" onClick={() => setAsk({ text: t.deleteAsk, label: t.delete, run: () => act("delete", {}, left) })}><Trash />{t.delete}</button>}
    </Sheet>
  );
}
