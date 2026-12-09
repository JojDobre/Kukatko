import Link from "next/link";
import { sql } from "@/lib/db";
import { isAdmin } from "@/lib/admin";
import { SITE, SITE_URL } from "@/lib/site";
import { Back, Bell, Chart, Check, Crown, Db, Msg, Refresh, Shield, Star, Users } from "@/components/icons";

export const dynamic = "force-dynamic";

/** Robot: ako starý môže byť posledný beh, kým ho označíme ako problém (v hodinách). */
const JOBS: Record<string, { label: string; maxH: number }> = {
  last_hourly_sync: { label: "Hodinová aktualizácia (nové epizódy, upozornenia)", maxH: 3 },
  last_full_sync: { label: "Denná synchronizácia (TMDB, dostupnosť)", maxH: 30 },
  omdb: { label: "Hodnotenia IMDb a Rotten Tomatoes (OMDb)", maxH: 30 },
  last_tv_import: { label: "TV program (XMLTV)", maxH: 36 },
};
const PLACE_NAMES: Record<string, string> = { tile: "Dlaždica na Domove", sheet: "Panel medzi stránkami", poster: "Sponzorovaný plagát v katalógu" };
const SECTIONS = ["reviews", "promos", "clicks", "push", "robot", "premium", "accounts"] as const;
type Sec = (typeof SECTIONS)[number];

const fmtDT = (d: Date) => d.toLocaleString("sk-SK", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bratislava" });
const ago = (d: Date) => {
  const h = (Date.now() - d.getTime()) / 36e5;
  return h < 1 ? `pred ${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `pred ${Math.round(h)} h` : `pred ${Math.round(h / 24)} dňami`;
};
const n = (x: number) => x.toLocaleString("sk-SK");

export default async function Admin({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  if (!process.env.ADMIN_TOKEN || process.env.ADMIN_TOKEN.length < 12) {
    return <div className="tile"><h1>Administrácia je vypnutá</h1><p className="muted">Nastav v .env premennú ADMIN_TOKEN (aspoň 12 znakov) a reštartuj web.</p></div>;
  }
  if (!(await isAdmin())) {
    return (
      <form className="tile set" method="post" action="/api/admin/login" style={{ maxWidth: 420 }}>
        <h1 style={{ fontSize: 24 }}>{SITE}: administrácia</h1>
        <label htmlFor="token" className="muted">Heslo (ADMIN_TOKEN)</label>
        <input id="token" name="token" type="password" className="inp" autoComplete="current-password" required />
        <button className="btn">Prihlásiť</button>
      </form>
    );
  }
  const s = (await searchParams).s;
  const sec: Sec | null = SECTIONS.includes(s as Sec) ? (s as Sec) : null;

  const [[c], state] = await Promise.all([
    sql<{ titles: number; devices: number; devices7: number; follows: number; push: number; pushDevices: number; premium: number; viaPlay: number; expiring: number;
      reviews: number; pending: number; reported: number; accounts: number; accounts7: number; promos: number; clicks30: number; clicksPrev: number }[]>`SELECT
      (SELECT count(*)::int FROM titles) AS titles, (SELECT count(*)::int FROM devices) AS devices,
      (SELECT count(*)::int FROM devices WHERE created_at > now() - interval '7 days') AS devices7,
      (SELECT count(*)::int FROM follows) AS follows,
      (SELECT count(*)::int FROM push_subscriptions) AS push, (SELECT count(DISTINCT device_id)::int FROM push_subscriptions) AS "pushDevices",
      (SELECT count(*)::int FROM devices WHERE premium_until > now()) AS premium,
      (SELECT count(*)::int FROM devices WHERE premium_until > now() AND play_token IS NOT NULL) AS "viaPlay",
      (SELECT count(*)::int FROM devices WHERE premium_until BETWEEN now() AND now() + interval '7 days') AS expiring,
      (SELECT count(*)::int FROM reviews) AS reviews, (SELECT count(*)::int FROM reviews WHERE status = 'pending') AS pending,
      (SELECT count(*)::int FROM reviews WHERE reports > 0 AND status <> 'hidden') AS reported,
      (SELECT count(*)::int FROM accounts) AS accounts, (SELECT count(*)::int FROM accounts WHERE created_at > now() - interval '7 days') AS accounts7,
      (SELECT count(*)::int FROM promos WHERE active AND current_date BETWEEN starts_at AND ends_at) AS promos,
      (SELECT coalesce(sum(count), 0)::int FROM clicks WHERE day > current_date - 30) AS clicks30,
      (SELECT coalesce(sum(count), 0)::int FROM clicks WHERE day <= current_date - 30 AND day > current_date - 60) AS "clicksPrev"`,
    sql<{ key: string; value: any; updated_at: Date }[]>`SELECT key, value, updated_at FROM kv ORDER BY key`,
  ]);
  const jobs = Object.entries(JOBS).map(([key, j]) => {
    const r = state.find((x) => x.key === key);
    return { key, ...j, at: r?.updated_at ?? null, ok: !!r && Date.now() - r.updated_at.getTime() < j.maxH * 36e5, value: r?.value };
  });
  const bad = jobs.filter((j) => !j.ok);
  const lastRun = state.reduce<Date | null>((m, x) => (!m || x.updated_at > m ? x.updated_at : m), null);
  const host = new URL(SITE_URL).host;
  const delta = c.clicksPrev ? Math.round(((c.clicks30 - c.clicksPrev) / c.clicksPrev) * 100) : null;

  const head = (title: string, back: boolean) => (
    <div className="w4 ad-head">
      {back ? <Link className="round sm" href="/admin" aria-label="Späť"><Back /></Link> : <span className="ad-logo"><Shield /></span>}
      <span><h1>{title}</h1><small className="muted">{host}</small></span>
      <Link className="round sm" href={sec ? `/admin?s=${sec}` : "/admin"} aria-label="Obnoviť"><Refresh /></Link>
    </div>
  );
  const row = (k: Sec, icon: React.ReactNode, color: string, title: string, sub: string, badge?: React.ReactNode) => (
    <Link href={`/admin?s=${k}`} className="pf-row">
      <span className="pf-ic" style={{ background: color }}>{icon}</span>
      <span className="ad-rt"><b>{title}</b><small className="muted">{sub}</small></span>
      {badge}<span className="pf-chev" aria-hidden="true">›</span>
    </Link>
  );
  const badge = (x: number | string, warn = false) => <b className={`ad-badge${warn ? " warn" : ""}`}>{x}</b>;

  if (!sec) {
    return (
      <div className="bento">
        {head("Administrácia", false)}
        <section className={`tile w4 ad-health${bad.length ? " warn" : ""}`}>
          <div className="ad-hrow">
            <span className="ad-hic">{bad.length ? "!" : <Check />}</span>
            <span><b>{bad.length ? `${bad.length === 1 ? "1 úloha robota mešká" : `${bad.length} úlohy robota meškajú`}` : "Všetko beží"}</b>
              <small>{lastRun ? `Posledný beh robota ${fmtDT(lastRun)}` : "Robot ešte nebežal"}</small></span>
          </div>
          <div className="ad-kpis">
            <span><b className="mono">{n(c.devices)}</b><small>zariadení · +{c.devices7} za 7 dní</small></span>
            <span><b className="mono">{n(c.premium)}</b><small>prémium</small></span>
            <span><b className="mono">{n(c.titles)}</b><small>titulov</small></span>
          </div>
        </section>
        <nav className="tile w4 pf-list" aria-label="Obsah">
          {row("reviews", <Msg />, "#FF5A1F", "Recenzie", `${c.pending} čaká · ${c.reported} nahlásených · ${n(c.reviews)} spolu`, c.pending + c.reported ? badge(c.pending + c.reported) : undefined)}
          {row("promos", <Star />, "#E0A21F", "Odporúčané boxy", c.promos ? `${c.promos} aktívne teraz` : "Žiadny aktívny box")}
          {row("clicks", <Chart />, "#16A361", "Kliky na platformy", `${n(c.clicks30)} za 30 dní${delta != null ? ` · ${delta >= 0 ? "+" : ""}${delta} %` : ""}`)}
          {row("push", <Bell />, "#1399C6", "Push odbery", `${n(c.push)} odberov na ${n(c.pushDevices)} zariadeniach · ${n(c.follows)} sledovaní`)}
        </nav>
        <nav className="tile w4 pf-list" aria-label="Systém">
          {row("robot", <Db />, "#3A3A3C", "Robot a synchronizácia", bad.length ? bad.map((j) => j.label.split(" (")[0]).join(", ") + " mešká" : "Všetky úlohy v poriadku", bad.length ? badge("!", true) : undefined)}
          {row("premium", <Crown />, "#E0A21F", "Prémium a Google Play", `${c.premium} aktívnych · ${c.viaPlay} cez Google Play · ${c.expiring} končí do 7 dní`)}
          {row("accounts", <Users />, "#5B2BE0", "Účty", `${n(c.accounts)} cez Google · +${c.accounts7} za 7 dní`)}
        </nav>
      </div>
    );
  }

  return <div className="bento">{head(TITLES[sec], true)}<Section sec={sec} jobs={jobs} c={c} /></div>;
}

const TITLES: Record<Sec, string> = {
  reviews: "Recenzie", promos: "Odporúčané boxy", clicks: "Kliky na platformy", push: "Push odbery",
  robot: "Robot a synchronizácia", premium: "Prémium a Google Play", accounts: "Účty",
};

async function Section({ sec, jobs, c }: { sec: Sec; jobs: { key: string; label: string; maxH: number; at: Date | null; ok: boolean; value: any }[]; c: Record<string, number> }) {
  const post = (action: string, id: number, label: string, path = "review", cls = "btn soft") => (
    <form method="post" action={`/api/admin/${path}`}><input type="hidden" name="id" value={id} /><input type="hidden" name="action" value={action} /><button className={cls}>{label}</button></form>
  );
  if (sec === "reviews") {
    const queue = await sql<{ id: number; body: string; nickname: string | null; status: string; reports: number; created_at: Date; name: string; lang: string; author: number; authorReports: number }[]>`
      SELECT r.id, r.body, r.nickname, r.status, r.reports, r.created_at, r.lang,
        t.original_name || CASE WHEN r.season > 0 THEN ' · S' || lpad(r.season::text, 2, '0') || 'E' || lpad(r.episode::text, 2, '0') ELSE '' END AS name,
        (SELECT count(*)::int FROM reviews x WHERE x.device_id = r.device_id) AS author,
        (SELECT coalesce(sum(x.reports), 0)::int FROM reviews x WHERE x.device_id = r.device_id) AS "authorReports"
      FROM reviews r JOIN titles t ON t.id = r.title_id
      WHERE r.status = 'pending' OR (r.reports > 0 AND r.status <> 'hidden') OR r.created_at > now() - interval '2 days'
      ORDER BY (r.status = 'pending') DESC, r.reports DESC, r.created_at DESC LIMIT 100`;
    if (!queue.length) return <div className="tile w4"><p className="muted">Nič na kontrolu.</p></div>;
    return <>{queue.map((r) => (
      <div key={r.id} className="tile w4 ad-rev">
        <div className="ad-revh"><b>{r.name}</b>
          {r.reports > 0 ? <span className="ad-tag bad">{r.reports}× nahlásené</span> : r.status === "pending" ? <span className="ad-tag">čaká</span> : <span className="ad-tag soft">{r.status === "hidden" ? "skrytá" : "nová"}</span>}</div>
        <small className="muted">{r.nickname ?? "anonym"} · {r.lang} · {fmtDT(r.created_at)} · autor má {r.author} recenzií{r.authorReports ? `, ${r.authorReports}× nahlásený` : ""}</small>
        <p>{r.body}</p>
        <div className="frow">{post("approve", r.id, "Schváliť")}{post("hide", r.id, "Skryť")}{post("delete", r.id, "Zmazať")}{r.author > 1 && post("ban", r.id, `Zmazať všetky od autora (${r.author})`, "review", "btn soft danger")}</div>
      </div>
    ))}</>;
  }
  if (sec === "promos") {
    const promos = await sql<{ id: number; label: string; headline: string; url: string; langs: string[]; starts_at: string; ends_at: string; active: boolean; impressions: number; clicks: number; placement: string }[]>`
      SELECT id, label, headline, url, langs, placement, starts_at, ends_at, active, impressions, clicks FROM promos ORDER BY created_at DESC LIMIT 50`;
    return (
      <>
        <div className="tile w4"><p className="muted">Kde sa box zobrazí: <b>Dlaždica na Domove</b> (štítok „Reklama“), <b>Panel medzi stránkami</b> (zospodu, max. raz za deň na zariadenie, „Preskočiť“ po 3 s) alebo <b>Sponzorovaný plagát</b> v katalógu (štítok „Sponzor“, hodí sa obrázok na výšku 2:3 alebo TMDB titul). Prémioví užívatelia ho nevidia. Ak je aktívnych viac na jednom mieste, striedajú sa náhodne.</p></div>
        {promos.map((p) => (
          <div key={p.id} className="tile w4 ad-rev">
            <div className="ad-revh"><b>{p.label || p.headline}</b><span className={`ad-tag${p.active ? "" : " soft"}`}>{p.active ? "zapnutý" : "vypnutý"}</span></div>
            <span>{p.headline}</span>
            <small className="muted">{PLACE_NAMES[p.placement] ?? p.placement} · {p.starts_at} až {p.ends_at} · {p.langs.length ? p.langs.join(", ") : "všetky jazyky"} · {p.url}</small>
            <small className="mono">{n(p.impressions)} zobrazení · {n(p.clicks)} klikov{p.impressions ? ` (${((p.clicks / p.impressions) * 100).toFixed(1)} %)` : ""}</small>
            <div className="frow">{post("toggle", p.id, p.active ? "Vypnúť" : "Zapnúť", "promo")}{post("delete", p.id, "Zmazať", "promo", "btn soft danger")}</div>
          </div>
        ))}
        <form method="post" action="/api/admin/promo" className="tile w4 promoform">
          <div className="lbl"><span>Nový box</span></div>
          <input type="hidden" name="action" value="create" />
          <select className="inp" name="placement" defaultValue="tile">{Object.entries(PLACE_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <input className="inp" name="label" placeholder="Interný názov (napr. Netflix december)" />
          <input className="inp" name="headline" placeholder="Nadpis *" required maxLength={120} />
          <input className="inp" name="body" placeholder="Krátky text" maxLength={240} />
          <input className="inp" name="url" placeholder="Cieľová adresa https://… *" required />
          <input className="inp" name="image" placeholder="Obrázok https://… (nepovinné)" />
          <div className="frow">
            <select className="inp" name="kind" style={{ width: "auto" }}><option value="tv">Seriál</option><option value="movie">Film</option></select>
            <input className="inp" name="tmdb" placeholder="TMDB id titulu (plagát, nepovinné)" style={{ flex: 1 }} />
          </div>
          <input className="inp" name="langs" placeholder="Jazyky, napr. sk,cs (prázdne = všetky)" />
          <div className="frow"><label className="muted small">Od <input className="inp" type="date" name="starts" /></label><label className="muted small">Do <input className="inp" type="date" name="ends" /></label></div>
          <button className="btn" style={{ alignSelf: "flex-start" }}>Pridať box</button>
        </form>
      </>
    );
  }
  if (sec === "clicks") {
    const [byProv, byTitle] = await Promise.all([
      sql<{ name: string; region: string; clicks: number }[]>`
        SELECT coalesce(p.name, c.provider_id::text) AS name, c.region, sum(c.count)::int AS clicks
        FROM clicks c LEFT JOIN providers p ON p.id = c.provider_id
        WHERE c.day > current_date - 30 GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 30`,
      sql<{ name: string; clicks: number }[]>`
        SELECT t.original_name AS name, sum(c.count)::int AS clicks FROM clicks c JOIN titles t ON t.id = c.title_id
        WHERE c.day > current_date - 30 GROUP BY 1 ORDER BY 2 DESC LIMIT 20`,
    ]);
    const max = Math.max(1, ...byProv.map((x) => x.clicks));
    return (
      <>
        <div className="tile w2"><div className="lbl"><span>Platformy · 30 dní</span><span>{n(c.clicks30)}</span></div>
          {byProv.length ? byProv.map((r) => (
            <div key={r.name + r.region} className="gbar"><span>{r.name} <small className="muted">{r.region}</small></span><span className="bar"><i style={{ width: `${(r.clicks / max) * 100}%` }} /></span><span className="mono">{r.clicks}</span></div>
          )) : <p className="muted">Zatiaľ žiadne kliky.</p>}</div>
        <div className="tile w2"><div className="lbl"><span>Najklikanejšie tituly · 30 dní</span></div>
          {byTitle.length ? byTitle.map((r, i) => <div key={r.name} className="ep"><span className="mono">{i + 1}.</span><span>{r.name}</span><span className="mono">{r.clicks}</span></div>)
            : <p className="muted">Zatiaľ žiadne kliky.</p>}</div>
      </>
    );
  }
  if (sec === "push") {
    const byLang = await sql<{ lang: string; n: number }[]>`
      SELECT coalesce(d.lang, '?') AS lang, count(*)::int AS n FROM push_subscriptions p LEFT JOIN devices d ON d.id = p.device_id GROUP BY 1 ORDER BY 2 DESC`.catch(() => []);
    return (
      <>
        <div className="tile stat"><span className="lbl">Odbery</span><span className="rv">{n(c.push)}</span></div>
        <div className="tile stat"><span className="lbl">Zariadenia</span><span className="rv">{n(c.pushDevices)}</span></div>
        <div className="tile stat"><span className="lbl">Sledovania</span><span className="rv">{n(c.follows)}</span></div>
        {byLang.length > 0 && <div className="tile w4"><div className="lbl"><span>Podľa jazyka</span></div>
          {byLang.map((r) => <div key={r.lang} className="ep"><span className="mono">{r.lang}</span><span /><span className="mono">{r.n}</span></div>)}</div>}
      </>
    );
  }
  if (sec === "robot") {
    return <>{jobs.map((j) => (
      <div key={j.key} className="tile w4 ad-job">
        <div className="ad-revh"><i className={`ad-dot${j.ok ? "" : " bad"}`} /><b>{j.label}</b></div>
        <small className="muted">{j.at ? `${fmtDT(j.at)} · ${ago(j.at)} · má bežať aspoň raz za ${j.maxH} h` : "Ešte nebežalo"}</small>
        {j.value && <details><summary className="muted small">Podrobnosti</summary><pre className="mono small">{JSON.stringify(j.value, null, 2)}</pre></details>}
      </div>
    ))}</>;
  }
  if (sec === "premium") {
    return (
      <>
        <div className="tile stat"><span className="lbl">Aktívne</span><span className="rv">{c.premium}</span></div>
        <div className="tile stat"><span className="lbl">Cez Google Play</span><span className="rv">{c.viaPlay}</span></div>
        <div className="tile stat"><span className="lbl">Končí do 7 dní</span><span className="rv">{c.expiring}</span></div>
        <div className="tile w4"><p className="muted">Stav predplatných z Google Play sa overuje každý deň o 6:25. Zrušenia a vrátenia peňazí spravuješ v Google Play Console.</p></div>
      </>
    );
  }
  const accs = await sql<{ email: string | null; name: string | null; created_at: Date; last_login: Date; browsers: number }[]>`
    SELECT a.email, a.name, a.created_at, a.last_login, (SELECT count(*)::int FROM account_logins l WHERE l.account_id = a.id) AS browsers
    FROM accounts a ORDER BY a.last_login DESC LIMIT 50`;
  return (
    <>
      <div className="tile stat"><span className="lbl">Účty</span><span className="rv">{n(c.accounts)}</span></div>
      <div className="tile stat"><span className="lbl">Nové za 7 dní</span><span className="rv">{c.accounts7}</span></div>
      <div className="tile w4"><div className="lbl"><span>Posledné prihlásenia</span></div>
        {accs.length ? accs.map((a, i) => (
          <div key={i} className="ep" style={{ gridTemplateColumns: "1fr auto" }}><span><b>{a.name ?? "—"}</b><br /><small className="muted">{a.email}</small></span>
            <small className="muted mono">{fmtDT(a.last_login)} · {a.browsers}×</small></div>
        )) : <p className="muted">Zatiaľ žiadne účty.</p>}</div>
    </>
  );
}
