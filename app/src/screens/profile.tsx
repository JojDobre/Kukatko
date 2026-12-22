import { fmtDate, img } from "@/lib/format";
import { plural } from "@/lib/i18n";
import { SITE } from "@/lib/site";
import { platformStyle } from "@/lib/platforms";
import { ALL_LOCALES, LANGS, href as langHref, regionName } from "@/lib/locales";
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
import { Cards, Layers, ListPlus } from "@/components/icons";
import type { ProfileData } from "./profile.load";
import type { ScreenProps } from "./types";

const initials = (s: string) => s.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();

export default function ProfileView({ data, lang, d, ctx, h }: ScreenProps<ProfileData>) {
  const { sp, p, a, info, account, counts, providers, selected, app, premiumOn, active, regions, mine, notifyOn, g } = data;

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
            <span className="pf-me-t"><b>{a.guest}</b><small>{g.login ? a.guestText : p.noAccountText}</small></span>
          </div>
          {g.login && <a className="pf-google" href={`/api/auth/google?next=${encodeURIComponent(h("/profile"))}`}><GoogleG />{a.google}</a>}
        </section>
      )}

      {premiumOn && (g.play || active) && (
        <PlayPremium site={SITE} sku={g.sku} price={g.price} inApp={app} storeUrl={g.store}
          until={active ? fmtDate(info.premiumUntil!.toISOString(), lang, { day: "numeric", month: "numeric", year: "numeric" }) : null}
          manageUrl={g.manage} />
      )}

      <section className="tile w4 pf-list">
        <ProfileRow icon={<Cards />} color="#B7791F" title={d.album.title} value={counts.cards || null} href={h("/album")} />
        <ProfileRow icon={<ListPlus />} color="#FF5A1F" title={d.pl.title} value={counts.playlists || null} href={h("/playlists")} />
        <ProfileRow icon={<Layers />} color="#1399C6" title={d.saga.title} href={h("/sagas")} />
      </section>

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
        <ProfileRow icon={<Download />} color="#9B2C55" title={d.importer.title} initialOpen={sp.import === "1"}><ImportBox /></ProfileRow>
      </section>

      <section className="tile w4 pf-list">
        <ProfileRow icon={<Info />} color="#8E8E93" title={d.footer.about} href={h("/about")} />
        {account && <ProfileRow icon={<LogoutIc />} color="#D81F26" title={a.logout} danger><Logout /></ProfileRow>}
        <ProfileRow icon={<Trash />} color="#D81F26" title={a.deleteTitle} danger initialOpen={sp.del === "1"}><DeleteData premium={active} /></ProfileRow>
      </section>
    </div>
  );

}
