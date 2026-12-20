"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { platformStyle } from "@/lib/platforms";
import { useI18n } from "./I18n";
import { toast } from "./toast";
import { prefsChanged } from "./Nav";

type Prov = { id: number; name: string; count: number };

/** Profil: výber krajiny (platformy a TV program) a predplatených platforiem. */
export default function RegionPlatforms({ regions, region, providers, selected }: {
  regions: { code: string; name: string }[]; region: string; providers: Prov[]; selected: number[];
}) {
  const { d } = useI18n();
  const p = d.profile;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [plats, setPlats] = useState(selected);
  // Prepínanie krajiny trvá (nové dáta všetkých obrazoviek): koliesko, kým nepríde nová krajina.
  const [switching, setSwitching] = useState<string | null>(null);
  useEffect(() => {
    if (!switching) return;
    if (region === switching) { setSwitching(null); return; }
    const t = setTimeout(() => setSwitching(null), 15000);
    return () => clearTimeout(t);
  }, [region, switching]);
  useEffect(() => setPlats(selected), [selected.join(".")]); // eslint-disable-line react-hooks/exhaustive-deps

  async function changeRegion(code: string) {
    setSwitching(code);
    document.cookie = `region=${code}; path=/; max-age=31536000; samesite=lax`;
    // Zariadenie si krajinu zapamätá aj na serveri (upozornenia posiela podľa nej).
    await fetch("/api/region", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => {});
    start(() => prefsChanged(router));
  }

  async function toggle(id: number) {
    const next = plats.includes(id) ? plats.filter((x) => x !== id) : [...plats, id];
    setPlats(next);
    document.cookie = `plats_${region}=${next.join(".")}; path=/; max-age=31536000; samesite=lax`;
    const res = await fetch("/api/platforms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ region, ids: next }) }).catch(() => null);
    toast(res?.ok ? p.saved : d.follow.saveError);
    if (res?.ok) prefsChanged(router);
  }

  return (<>
    {switching && <div className="nav-spin" role="progressbar" aria-label={p.region}><i /></div>}
    <div className="tile w4 set regplat" aria-busy={pending || !!switching}>
      <div className="lbl"><span>{p.regionSection}</span></div>
      <label htmlFor="pRegion">
        <span>{p.region}<small>{p.regionHint}</small></span>
        <select id="pRegion" className="sel" value={switching ?? region} disabled={!!switching} onChange={(e) => changeRegion(e.target.value)}>
          {regions.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
        </select>
      </label>
      <div className="pblock">
        <span>{p.myPlatforms}<small>{p.myPlatformsHint}</small></span>
        {providers.length ? (
          <div className="pgrid" role="group" aria-label={p.myPlatforms}>
            {providers.map((x) => {
              const st = platformStyle(x.name);
              const on = plats.includes(x.id);
              return (
                <button key={x.id} className={`pchip${on ? " on" : ""}`} aria-pressed={on} onClick={() => toggle(x.id)}>
                  <span className="pdot" style={{ background: st.color }} />{x.name}<span className="cnt">{x.count}</span>
                </button>
              );
            })}
          </div>
        ) : <p className="muted">{p.noProviders}</p>}
        {providers.length > 0 && plats.length === 0 && <small>{p.platformsNone}</small>}
      </div>
    </div>
  </>);
}
