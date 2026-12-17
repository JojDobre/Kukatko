"use client";
import { useRouter } from "next/navigation";
import { prefsChanged } from "./Nav";
import { useEffect, useRef, useState, useTransition } from "react";
import { platformStyle } from "@/lib/platforms";
import { useI18n } from "./I18n";
import { toast } from "./toast";
import { enablePush, pushSupported } from "./push-client";
import { Bell, Chart, Check, Grid, List, User } from "./icons";

type Prov = { id: number; name: string; logo: string | null; count: number };

const STEPS = 4;
const done = () => {
  document.cookie = "onb=1; path=/; max-age=63072000; samesite=lax";
  try { localStorage.setItem("seeno.onb", "1"); } catch { /* súkromné okno */ }
};

/** Beží appka ako nainštalovaná (Android appka / PWA)? Na bežnom webe sprievodcu neukazujeme. */
function isApp() {
  const q = location.search;
  if (q.includes("onb=1")) return true;
  return q.includes("zdroj=app") || /(^|; )app=1/.test(document.cookie) || document.referrer.startsWith("android-app://")
    || matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches;
}

/**
 * Sprievodca pri prvom spustení appky: privítanie, krajina a platformy, sledovanie zvončekom,
 * spodné menu. Server ho pošle len zariadeniu, ktoré ešte nič nenastavilo (cookie onb, krajina,
 * platformy ani sledované tituly). Po dokončení alebo preskočení sa už neukáže.
 */
export default function Onboarding({ site, region, regions, providers }: {
  site: string; region: string; regions: { code: string; name: string }[]; providers: Prov[];
}) {
  const { d, fmt } = useI18n();
  const o = d.onb;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [plats, setPlats] = useState<number[]>([]);
  const [push, setPush] = useState<"idle" | "busy" | "on">("idle");
  const [pending, start] = useTransition();
  const touch = useRef<number | null>(null);

  useEffect(() => {
    let seen = false;
    try { seen = localStorage.getItem("seeno.onb") === "1"; } catch { /* nič */ }
    if (seen) { done(); return; }
    if (!isApp()) return;
    // Až po úvodnej obrazovke appky.
    const t = setTimeout(() => {
      document.cookie = "onb=run; path=/; max-age=86400; samesite=lax";
      setOpen(true);
    }, document.documentElement.classList.contains("splash") ? 900 : 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  if (!open) return null;

  function finish() {
    done();
    setOpen(false);
    if (plats.length) prefsChanged(router);
  }
  const next = () => (step < STEPS - 1 ? setStep(step + 1) : finish());
  const back = () => setStep(Math.max(0, step - 1));

  async function changeRegion(code: string) {
    setPlats([]);
    document.cookie = `region=${code}; path=/; max-age=31536000; samesite=lax`;
    await fetch("/api/region", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => {});
    start(() => prefsChanged(router));
  }
  async function toggle(id: number) {
    const nx = plats.includes(id) ? plats.filter((x) => x !== id) : [...plats, id];
    setPlats(nx);
    document.cookie = `plats_${region}=${nx.join(".")}; path=/; max-age=31536000; samesite=lax`;
    await fetch("/api/platforms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ region, ids: nx }) }).catch(() => {});
  }
  async function turnOnPush() {
    setPush("busy");
    const ok = await enablePush().catch(() => false);
    setPush(ok ? "on" : "idle");
    toast(ok ? o.pushOn : o.pushOff);
  }

  const menu = [
    { icon: <Grid />, label: d.nav.home, text: o.menu.home },
    { icon: <List />, label: d.nav.catalog, text: o.menu.catalog },
    { icon: <Chart />, label: d.nav.charts, text: o.menu.charts },
    { icon: <Bell />, label: d.nav.watchlist, text: o.menu.watchlist },
    { icon: <User />, label: d.nav.profile, text: o.menu.profile },
  ];

  return (
    <div className="onb" role="dialog" aria-modal="true" aria-labelledby="onb-h"
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touch.current == null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        touch.current = null;
        if (step === 1 && (e.target as HTMLElement).closest(".onb-plats")) return;
        if (dx < -60) next(); else if (dx > 60) back();
      }}>
      <div className="onb-top">
        <div className="onb-bars" aria-hidden="true">
          {Array.from({ length: STEPS }, (_, i) => <i key={i} className={i <= step ? "on" : ""} />)}
        </div>
        {step < STEPS - 1 && <button type="button" className="onb-skip" onClick={finish}>{o.skip}</button>}
      </div>

      <div className="onb-body" key={step}>
        {step === 0 && (
          <>
            <div className="onb-hero" aria-hidden="true">
              <span className="onb-card c1" /><span className="onb-card c2" /><span className="onb-card c3" />
              <span className="onb-logo"><i /></span>
            </div>
            <h1 id="onb-h">{fmt(o.w1Title, { site })}</h1>
            <p className="onb-lead">{o.w1Text}</p>
            <ul className="onb-points">{o.w1Points.map((x) => <li key={x}><span><Check /></span>{x}</li>)}</ul>
          </>
        )}

        {step === 1 && (
          <>
            <h1 id="onb-h">{o.platTitle}</h1>
            <p className="onb-lead">{o.platText}</p>
            <label className="onb-country">
              <span>{o.country}</span>
              <select className="sel" value={region} onChange={(e) => changeRegion(e.target.value)} disabled={pending}>
                {regions.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
              </select>
            </label>
            <div className="onb-plats" role="group" aria-label={o.platTitle} aria-busy={pending}>
              {providers.map((x) => {
                const st = platformStyle(x.name);
                const on = plats.includes(x.id);
                return (
                  <button key={x.id} type="button" className={`onb-plat${on ? " on" : ""}`} aria-pressed={on} onClick={() => toggle(x.id)}>
                    <span className="onb-plogo">{x.logo ? <img src={x.logo} alt="" /> : <span style={{ background: st.color }}>{st.short}</span>}
                      {on && <i><Check /></i>}</span>
                    <small>{x.name}</small>
                  </button>
                );
              })}
            </div>
            {!plats.length && <p className="onb-note">{o.platNone}</p>}
          </>
        )}

        {step === 2 && (
          <>
            <div className="onb-bell" aria-hidden="true">
              <span className="onb-poster" />
              <span className="onb-bellbtn"><Bell /></span>
              <span className="onb-notif"><b>{site}</b><small>{o.notif}</small></span>
            </div>
            <h1 id="onb-h">{o.followTitle}</h1>
            <p className="onb-lead">{o.followText}</p>
            {pushSupported() && (
              <button type="button" className={`btn${push === "on" ? " soft" : ""} onb-push`} onClick={turnOnPush} disabled={push !== "idle"}>
                {push === "on" ? <><Check />{o.pushOn}</> : <><Bell />{o.pushBtn}</>}
              </button>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <h1 id="onb-h">{o.menuTitle}</h1>
            <ul className="onb-menu">
              {menu.map((m) => <li key={m.label}><span className="onb-mi">{m.icon}</span><span><b>{m.label}</b><small>{m.text}</small></span></li>)}
            </ul>
          </>
        )}
      </div>

      <div className="onb-foot">
        {step > 0 ? <button type="button" className="btn soft" onClick={back}>{o.back}</button> : <span />}
        <button type="button" className="btn onb-next" onClick={next}>{step < STEPS - 1 ? o.next : o.start}</button>
      </div>
    </div>
  );
}
