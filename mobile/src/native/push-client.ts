import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";
import { go } from "./nav";

/**
 * Upozornenia v natívnej appke cez Firebase Cloud Messaging. Rovnaké rozhranie ako webový
 * push-client (FollowButton, Settings ho používajú bez zmeny), token ide na /api/push.
 */
const KEY = "seeno:fcm";
const native = Capacitor.isNativePlatform();
let perm: NotificationPermission = "default";
let waiting: ((t: string | null) => void) | null = null;

const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const save = (t: string | null) => { try { if (t) localStorage.setItem(KEY, t); else localStorage.removeItem(KEY); } catch {} };
const map = (s: string): NotificationPermission => (s === "granted" ? "granted" : s === "denied" ? "denied" : "default");

async function send(token: string) {
  const r = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fcm: token }) }).catch(() => null);
  return !!r?.ok;
}

/** Pri štarte: stav povolenia, kanál upozornení, obnova tokenu a otvorenie z upozornenia. */
export async function initPush() {
  // WebView nemá Notification; komponenty z webu čítajú Notification.permission.
  if (!("Notification" in window)) {
    (window as unknown as { Notification: unknown }).Notification = {
      get permission() { return perm; },
      requestPermission: async () => perm,
    };
  }
  if (!native) return;
  perm = map((await PushNotifications.checkPermissions()).receive);
  await PushNotifications.createChannel({ id: "episodes", name: "Nové epizódy", importance: 4, visibility: 1 }).catch(() => {});
  await PushNotifications.addListener("registration", (t) => {
    const old = saved();
    save(t.value);
    if (old !== t.value || !waiting) void send(t.value);
    waiting?.(t.value); waiting = null;
  });
  await PushNotifications.addListener("registrationError", () => { waiting?.(null); waiting = null; });
  await PushNotifications.addListener("pushNotificationActionPerformed", (a) => {
    const url = (a.notification.data as { url?: string } | undefined)?.url;
    if (url) go(url);
  });
  // Token sa môže zmeniť: pri každom štarte ho obnovíme, ak sú upozornenia zapnuté.
  if (perm === "granted" && saved()) void PushNotifications.register();
}

export const pushSupported = () => native;

export async function currentSubscription() {
  const t = saved();
  return t && perm === "granted" ? { endpoint: `fcm:${t}` } : null;
}

export async function enablePush(): Promise<boolean> {
  if (!native) return false;
  perm = map((await PushNotifications.requestPermissions()).receive);
  if (perm !== "granted") return false;
  const token = await new Promise<string | null>((resolve) => {
    waiting = resolve;
    void PushNotifications.register().catch(() => resolve(null));
    setTimeout(() => resolve(saved()), 15_000);
  });
  return !!token && (await send(token));
}

export async function disablePush() {
  const t = saved();
  if (!t) return;
  await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fcm: t }) }).catch(() => {});
  save(null);
  await PushNotifications.unregister().catch(() => {});
}
