import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { AD_TESTING, AD_UNIT, adsReady } from "./ads";

type AdRect = { id: string; x: number; y: number; w: number; h: number; max: number; on: boolean; r: number };
interface SeenoUi {
  setTheme(o: { bg: string; dark: boolean }): Promise<void>;
  syncAds(o: { unit: string | null; testing: boolean; hidden: boolean; top: number; bottom: number; slots: AdRect[] }): Promise<void>;
  addListener(ev: "adLoaded" | "adFailed", f: (e: { id: string; h?: number }) => void): Promise<PluginListenerHandle>;
}
const Ui = registerPlugin<SeenoUi>("SeenoUi");
const native = () => Capacitor.isNativePlatform();

/* ---------- Farba pod výrezom kamery a systémovou lištou = pozadie appky ---------- */

function hex(c: string) {
  const m = c.match(/\d+(\.\d+)?/g);
  if (!m || c.startsWith("#")) return c || "#EEEEF2";
  return "#" + m.slice(0, 3).map((n) => Math.round(+n).toString(16).padStart(2, "0")).join("");
}

let lastTheme = "";
function syncTheme() {
  const bg = hex(getComputedStyle(document.documentElement).getPropertyValue("--bg").trim());
  if (bg === lastTheme) return;
  lastTheme = bg;
  const n = parseInt(bg.slice(1, 7), 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  void Ui.setTheme({ bg, dark: lum < 0.5 }).catch(() => {});
}

/* ---------- Reklamy medzi sekciami ---------- */

type Reg = { el: HTMLElement; max: number; loaded?: boolean; on: (s: "loaded" | "failed", h?: number) => void };
const regs = new Map<string, Reg>();
let allowed = false;
let frame = 0;
let last = "";

/** Je nad stránkou otvorené okno/menu? Vtedy reklamy schováme, aby nič neprekrývali. */
function overlayOpen() {
  if (document.documentElement.classList.contains("splash")) return true;
  if (document.querySelector(".sheet-wrap,.adsheet-wrap,.onb,.nav-spin,dialog[open]")) return true;
  for (const m of document.querySelectorAll<HTMLElement>(".ddm")) if (m.offsetParent && getComputedStyle(m).visibility !== "hidden") return true;
  return false;
}

/** Spodná hranica viditeľnej plochy: nad spodným menu a nad oznámením (toast). */
function bottomEdge() {
  let b = window.innerHeight;
  for (const el of document.querySelectorAll<HTMLElement>(".tabbar,.toast.on")) {
    const r = el.getBoundingClientRect();
    if (r.height > 0 && getComputedStyle(el).display !== "none") b = Math.min(b, r.top - 6);
  }
  return Math.max(0, b);
}

function send() {
  frame = 0;
  const slots: AdRect[] = [];
  if (allowed) {
    for (const [id, r] of regs) {
      const b = r.el.getBoundingClientRect();
      if (b.width < 50) continue;
      slots.push({ id, x: b.left + scrollX, y: b.top + scrollY, w: b.width, h: b.height, max: r.max, on: !!r.loaded && !!r.el.closest(".adt-app.on"), r: parseFloat(getComputedStyle(r.el.closest(".tile") ?? r.el).borderBottomLeftRadius) || 0 });
    }
  }
  const msg = { unit: allowed ? AD_UNIT : null, testing: AD_TESTING, hidden: overlayOpen(), top: 0, bottom: bottomEdge(), slots };
  const key = JSON.stringify(msg);
  if (key === last) return;
  last = key;
  void Ui.syncAds(msg).catch(() => {});
}

export function scheduleAds() {
  if (!native() || frame) return;
  frame = requestAnimationFrame(send);
}

let seq = 0;
/** Zaregistruje miesto pre reklamu (dlaždica medzi sekciami). Vráti funkciu na odregistrovanie. */
export function registerAd(key: string, el: HTMLElement, max: number, on: Reg["on"]) {
  if (!native()) return () => {};
  const id = `${key}#${++seq}`;
  regs.set(id, { el, max, on });
  scheduleAds();
  return () => { regs.delete(id); scheduleAds(); };
}

export const adsNative = native;

export function initUi() {
  if (!native()) return;
  syncTheme();
  new MutationObserver(() => { syncTheme(); scheduleAds(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", syncTheme);

  void Ui.addListener("adLoaded", (e) => { const r = regs.get(e.id); if (r) { r.loaded = true; r.on("loaded", e.h); } scheduleAds(); });
  void Ui.addListener("adFailed", (e) => { regs.get(e.id)?.on("failed"); });

  const watch = () => {
    new ResizeObserver(scheduleAds).observe(document.body);
    new MutationObserver(scheduleAds).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "style", "open"] });
  };
  if (document.body) watch(); else addEventListener("DOMContentLoaded", watch);
  addEventListener("resize", scheduleAds);
  addEventListener("popstate", scheduleAds);
  const consent = () => void adsReady().then((ok) => { allowed = ok; scheduleAds(); });
  consent();
  addEventListener("seeno:consent", consent);
}
