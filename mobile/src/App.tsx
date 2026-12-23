import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BrowserRouter, useLocation, useNavigate, useNavigationType } from "react-router";
import Link from "next/link";
import { TabBar, TopNav } from "@/components/Nav";
import NavFx from "@/components/NavFx";
import PageFx from "@/components/PageFx";
import Toaster from "@/components/Toaster";
import Onboarding from "@/components/Onboarding";
import { I18nProvider } from "@/components/I18n";
import { dict } from "@/lib/i18n";
import { ALL_LOCALES, DEFAULT_LANG, LANGS, href, isLang, type Lang } from "@/lib/locales";
import { SITE } from "@/lib/site";
import { Film, Home, Search } from "@/components/icons";
import { getCookie, loadPage, refreshShell, useScreen, useShell } from "./data";

import { VIEWS } from "./views";

/** Jazyk podľa adresy (/en/…), bez predpony je to predvolený jazyk. */
export function langOf(pathname: string): Lang {
  const seg = pathname.split("/")[1];
  return isLang(seg) ? seg : DEFAULT_LANG;
}

const LANG_LIST = LANGS.map((code) => ({ code, name: ALL_LOCALES[code].name }));

function Spinner() {
  return <div className="nav-spin" role="progressbar" aria-busy="true" style={{ position: "relative", minHeight: "calc(100dvh - 140px)" }}><i /></div>;
}

/** Neexistujúca stránka: rovnaká ako na webe (vyhľadávanie, domov, katalóg). */
function NotFound({ lang }: { lang: Lang }) {
  const n = dict(lang).notFound;
  const nav = useNavigate();
  return (
    <div className="bento">
      <div className="tile w4 nf">
        <b className="nf-404" aria-hidden="true">404</b>
        <h1>{n.title}</h1>
        <p className="muted">{n.text}</p>
        <form className="search nf-search" role="search" onSubmit={(e) => {
          e.preventDefault();
          const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
          void nav(href(lang, q ? `/search?q=${encodeURIComponent(q)}` : "/search"));
        }}>
          <Search /><input name="q" type="search" enterKeyHint="search" placeholder={n.searchPh} aria-label={n.searchPh} />
        </form>
        <div className="nf-acts">
          <Link className="btn soft" href={href(lang, "/")}><Home />{n.home}</Link>
          <Link className="btn soft" href={href(lang, "/catalog")}><Film />{n.catalog}</Link>
        </div>
      </div>
    </div>
  );
}

/** Jedna obrazovka: dáta zo servera (alebo z cache) + vzhľad z webu. */
function Screen({ path, lang }: { path: string; lang: Lang }) {
  const { res, loading } = useScreen(path);
  const nav = useNavigate();
  const d = dict(lang);
  const pathname = path.split("?")[0];
  // Posledná zobrazená verzia tej istej obrazovky: pri zmene filtra, karty či hľadaného textu ju necháme
  // na mieste (hlavička titulu, pole hľadania…) a kým prídu nové dáta, stmavne len časť, ktorá sa mení.
  const last = useRef<{ pathname: string; res: NonNullable<typeof res> } | null>(null);
  if (res && !loading && !res.redirect && res.ctx) last.current = { pathname, res };
  useEffect(() => { if (res?.redirect) void nav(res.redirect, { replace: true }); }, [res?.redirect, nav]);
  const stale = (loading || res?.redirect) && last.current?.pathname === pathname ? last.current.res : null;
  const shown = stale ?? (loading || res?.redirect ? null : res);
  if (!shown) {
    if (loading || res?.redirect) return <Spinner />;
    return (
      <section className="tile w4" style={{ textAlign: "center" }}>
        <h1 style={{ fontSize: 24 }}>{d.app.offline}</h1>
        <p className="muted">{d.app.offlineText}</p>
        <button className="btn" onClick={() => void loadPage(path, true).catch(() => {})}>{d.app.retry}</button>
      </section>
    );
  }
  const View = VIEWS[shown.screen];
  if (!View || shown.status === 404) return <NotFound lang={lang} />;
  // Rovnaká štruktúra počas načítavania aj po ňom: React obrazovku nevymení (pole hľadania nestratí
  // kurzor ani klávesnicu), len sa jej pridá trieda a koliesko.
  return (
    <div className={stale ? "scr scr-pending" : "scr"} aria-busy={stale ? true : undefined}>
      <View data={shown.data} lang={lang} d={d} ctx={shown.ctx!} h={(p: string) => href(lang, p)} />
      {stale && <div className="nav-spin" role="progressbar"><i /></div>}
    </div>
  );
}

/** Posun stránky: nová stránka hore, návrat späť na pôvodné miesto (karty menu si to riešia samy). */
function useScrollMemory() {
  const loc = useLocation();
  const type = useNavigationType();
  const saved = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    if (type === "POP") scrollTo(0, saved.current.get(loc.key) ?? 0);
    else if (!(loc.state as { keepScroll?: boolean } | null)?.keepScroll) scrollTo(0, 0);
    const key = loc.key;
    return () => { saved.current.set(key, scrollY); };
  }, [loc.key, type, loc.state]);
}

function Shell() {
  const loc = useLocation();
  const path = loc.pathname + loc.search;
  const lang = langOf(loc.pathname);
  const d = dict(lang);
  const shell = useShell(lang);
  useScrollMemory();
  const nav = useNavigate();
  const i18n = useMemo(() => ({
    lang, d, defaultLang: DEFAULT_LANG, langs: LANG_LIST,
    switchTo: (url: string) => { refreshShell(); void nav(url, { replace: true }); },
  }), [lang, d, nav]);
  // Návrat späť na obrazovku spred zmeny jazyka: ukážeme ju v jazyku, ktorý je zvolený teraz.
  useLayoutEffect(() => {
    const want = getCookie("lang");
    if (!isLang(want) || want === lang) return;
    const bare = lang === DEFAULT_LANG ? loc.pathname : loc.pathname.slice(lang.length + 1) || "/";
    void nav(href(want, bare) + loc.search, { replace: true, state: loc.state });
  }, [lang, loc, nav]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  return (
    <I18nProvider value={i18n}>
      <div className="app">
        <header className="head">
          <Link href={href(lang, "/")} className="logo"><i aria-hidden="true" />{SITE}</Link>
          <TopNav badge={shell?.badge ?? 0} tv={shell?.tv ?? false} />
        </header>
        <PageFx key={loc.pathname}><Screen path={path} lang={lang} /></PageFx>
        <footer className="foot">
          <span>{d.footer.data}: TMDB. {d.footer.tmdb} {d.footer.availability}: JustWatch.</span>
          <span className="frow"><Link href={href(lang, "/about")}>{d.footer.about}</Link></span>
        </footer>
      </div>
      <TabBar />
      {shell?.onb && <Onboarding site={SITE} {...shell.onb} />}
      <Suspense fallback={null}><NavFx /></Suspense>
      <Toaster />
    </I18nProvider>
  );
}

export default function App() {
  return <BrowserRouter><Shell /></BrowserRouter>;
}
