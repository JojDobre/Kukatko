import type { Metadata } from "next";
import { deviceId, inApp } from "@/lib/device";
import { deviceInfo, providerList } from "@/lib/queries";
import { fmtDate, img } from "@/lib/format";
import { plural } from "@/lib/i18n";
import { page, type LangParams } from "@/lib/page";
import { SITE } from "@/lib/site";
import { selectedPlats } from "@/lib/prefs";
import { platformStyle } from "@/lib/platforms";
import { ALL_LOCALES, GLOBAL, LANGS, REGIONS, href as langHref, regionName } from "@/lib/locales";
import { currentAccount, deviceCounts } from "@/lib/account";
import { googleLoginEnabled, PLAY_PRODUCT, playEnabled, playManageUrl, playStoreUrl } from "@/lib/google";
import Settings from "@/components/Settings";
import Transfer from "@/components/Transfer";
import ImportBox from "@/components/ImportBox";
import IcalBox from "@/components/IcalBox";
import RegionPlatforms from "@/components/RegionPlatforms";
import ProfileRow, { ThemeValue } from "@/components/profile/ProfileRow";
import PlayPremium from "@/components/profile/PlayPremium";
import Logout from "@/components/profile/Logout";
import DeleteData from "@/components/profile/DeleteData";
import { Bell, Calendar, Download, Globe, GoogleG, Info, Langs, Logout as LogoutIc, Moon, Trash, Qr, Sync, Tv, User } from "@/components/icons";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { d } = await page(params);
  return { title: d.profile.metaTitle, robots: { index: false } };
}

const initials = (s: string) => s.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();

export default async function Profile({ params, searchParams }: { params: LangParams; searchParams: Promise<{ code?: string; login?: string; del?: string }> }) {
  const { lang, d, ctx, h } = await page(params);
  const p = d.profile, a = d.account;
  const sp = await searchParams;
  const dev = await deviceId();
  const [info, account, counts, providers, selected, app] = await Promise.all([
    deviceInfo(dev), currentAccount(dev), deviceCounts(dev), providerList(ctx.region, 1), selectedPlats(ctx.region), inApp(),
  ]);
  const premiumOn = process.env.PREMIUM_ENABLED === "true";
  const active = !!info.premiumUntil && info.premiumUntil > new Date();
  const regions = REGIONS.map((code) => ({ code, name: regionName(code, lang) }))
    .sort((x, y) => Number(y.code === GLOBAL) - Number(x.code === GLOBAL) || x.name.localeCompare(y.name, lang));
  const mine = providers.filter((x) => selected.includes(x.id)).slice(0, 4);
  const notifyOn = info.prefs.episodes || info.prefs.seasons || info.prefs.availability;
  const regionUi = <RegionPlatforms key={ctx.region} regions={regions} region={ctx.region} providers={providers.map(({ id, name, count }) => ({ id, name, count }))} selected={selected} />;
  const stats = (dark: boolean) => (
    <span className={`pf-stats${dark ? " dark" : ""}`}>
      <span><b className="mono">{counts.follows}</b><small>{a.following}</small></span>
      <span><b className="mono">{counts.want}</b><small>{a.want}</small></span>
      <span><b className="mono">{counts.ratings}</b><small>{a.ratings}</small></span>
    </span>
  );

  return (
    <div className="bento">
      <h1 className="pf-h1 w4">{d.nav.profile}</h1>
      {sp.login === "ok" && <div className="tile w4 okbox">{a.loginOk}</div>}
      {sp.login === "error" && <div className="tile w4 errbox">{a.loginError}</div>}

      {account ? (
        <section className="tile w4 pf-me">
          <span className="pf-glow" aria-hidden="true" />
          <div className="pf-me-top">
            <span className="pf-av">
              {account.picture ? <img src={account.picture} alt="" referrerPolicy="no-referrer" /> : <b>{initials(account.name ?? account.email ?? "?")}</b>}
              <i><GoogleG /></i>
            </span>
            <span className="pf-me-t"><b>{account.name ?? account.email}</b>{account.email && <small>{account.email}</small>}</span>
          </div>
          {stats(true)}
          <span className="pf-sync"><Sync />{plural(a.synced, Math.max(1, account.devices), lang)}</span>
        </section>
      ) : (
        <section className="tile w4 pf-guest">
          <div className="pf-me-top">
            <span className="pf-av guest"><User /></span>
            <span className="pf-me-t"><b>{a.guest}</b><small>{googleLoginEnabled() ? a.guestText : p.noAccountText}</small></span>
          </div>
          {googleLoginEnabled() && <a className="pf-google" href={`/api/auth/google?next=${encodeURIComponent(h("/profile"))}`}><GoogleG />{a.google}</a>}
        </section>
      )}

      {premiumOn && (playEnabled() || active) && (
        <PlayPremium site={SITE} sku={PLAY_PRODUCT()} price={process.env.PREMIUM_PRICE_LABEL ?? "1,99 €"} inApp={app} storeUrl={playStoreUrl()}
          until={active ? fmtDate(info.premiumUntil!.toISOString(), lang, { day: "numeric", month: "numeric", year: "numeric" }) : null}
          manageUrl={info.viaPlay ? playManageUrl() : null} />
      )}

      <h2 className="pf-gt w4">{a.gContent}</h2>
      <section className="tile w4 pf-list">
        <ProfileRow icon={<Globe />} color="#1399C6" title={p.region} value={regionName(ctx.region, lang)}>{regionUi}</ProfileRow>
        <ProfileRow icon={<Tv />} color="#E0452E" title={p.myPlatforms} value={mine.length ? (
          <span className="pf-logos">{mine.map((x) => { const st = platformStyle(x.name); const src = img(x.logo_path, "w92"); return src ? <img key={x.id} src={src} alt={x.name} /> : <span key={x.id} style={{ background: st.color }}>{st.short}</span>; })}</span>
        ) : a.allPlatforms}>{regionUi}</ProfileRow>
      </section>

      <h2 className="pf-gt w4">{a.gApp}</h2>
      <section className="tile w4 pf-list">
        <ProfileRow icon={<Bell />} color="#FF5A1F" title={p.notifications} value={notifyOn ? a.on : a.off}>
          <Settings initial={info.prefs} premium={active} premiumEnabled={premiumOn} part="notify" />
        </ProfileRow>
        <ProfileRow icon={<Moon />} color="#5B2BE0" title={p.appearance} value={<ThemeValue />}>
          <Settings initial={info.prefs} premium={active} premiumEnabled={premiumOn} part="theme" />
        </ProfileRow>
        <ProfileRow icon={<Langs />} color="#16A361" title={d.common.language} value={ALL_LOCALES[lang].name}>
          <div className="pf-langs">
            {LANGS.map((l) => <a key={l} href={langHref(l, "/profile")} className={l === lang ? "on" : ""} hrefLang={l}>{ALL_LOCALES[l].name}</a>)}
          </div>
        </ProfileRow>
      </section>

      <h2 className="pf-gt w4">{a.gData}</h2>
      <section className="tile w4 pf-list">
        <ProfileRow icon={<Qr />} color="#3A3A3C" title={p.transfer} initialOpen={!!sp.code}><Transfer initialCode={sp.code} /></ProfileRow>
        <ProfileRow icon={<Calendar />} color="#1A3FA0" title={d.ical.title}><IcalBox /></ProfileRow>
        <ProfileRow icon={<Download />} color="#9B2C55" title={d.importer.title}><ImportBox /></ProfileRow>
      </section>

      <section className="tile w4 pf-list">
        <ProfileRow icon={<Info />} color="#8E8E93" title={d.footer.about} href={h("/about")} />
        {account && <ProfileRow icon={<LogoutIc />} color="#D81F26" title={a.logout} danger><Logout /></ProfileRow>}
        <ProfileRow icon={<Trash />} color="#D81F26" title={a.deleteTitle} danger initialOpen={sp.del === "1"}><DeleteData premium={active} /></ProfileRow>
      </section>
    </div>
  );
}
