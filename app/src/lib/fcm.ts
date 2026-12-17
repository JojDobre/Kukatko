import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";

/**
 * Push upozornenia do natívnej Android appky cez Firebase Cloud Messaging (HTTP v1).
 * Servisný účet z FIREBASE_SERVICE_ACCOUNT (cesta k JSON súboru, JSON alebo JSON v base64).
 * Tokeny appky sú v push_subscriptions s endpointom „fcm:<token>“.
 */
type SA = { client_email: string; private_key: string; project_id: string };
let sa: SA | null | undefined;
function account(): SA | null {
  if (sa !== undefined) return sa;
  const v = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  try {
    const raw = !v ? null : v.startsWith("{") ? v : v.endsWith(".json") ? readFileSync(v, "utf8") : Buffer.from(v, "base64").toString("utf8");
    sa = raw ? (JSON.parse(raw) as SA) : null;
  } catch (e) {
    console.error("FIREBASE_SERVICE_ACCOUNT sa nedá načítať", e);
    sa = null;
  }
  return sa;
}

export const fcmEnabled = () => !!account();
export const FCM_PREFIX = "fcm:";

let cache: { token: string; exp: number } | null = null;
async function accessToken() {
  if (cache && cache.exp > Date.now() + 60_000) return cache.token;
  const a = account();
  if (!a) throw new Error("Chýba FIREBASE_SERVICE_ACCOUNT");
  const now = Math.floor(Date.now() / 1000);
  const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${enc({ alg: "RS256", typ: "JWT" })}.${enc({ iss: a.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 })}`;
  const sig = createSign("RSA-SHA256").update(unsigned).sign(a.private_key).toString("base64url");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${sig}` }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(`FCM token ${res.status}: ${j.error ?? ""}`);
  cache = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return cache.token;
}

export type FcmMsg = { title: string; body: string; url: string; image: string | null; tag: string };

/** Pošle správu. Vráti "gone", ak token už neplatí (appka odinštalovaná), inak true/false. */
export async function sendFcm(token: string, m: FcmMsg): Promise<true | false | "gone"> {
  const a = account();
  if (!a) return false;
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${a.project_id}/messages:send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: {
        token,
        notification: { title: m.title, body: m.body, ...(m.image ? { image: m.image } : {}) },
        data: { url: m.url, tag: m.tag },
        android: { ttl: "86400s", notification: { tag: m.tag, channel_id: "episodes", color: "#FF5A1F" } },
      },
    }),
  });
  if (res.ok) return true;
  const j = await res.json().catch(() => null);
  const code = j?.error?.details?.find((x: { errorCode?: string }) => x.errorCode)?.errorCode ?? j?.error?.status;
  if (res.status === 404 || code === "UNREGISTERED" || code === "INVALID_ARGUMENT") return "gone";
  console.error("FCM zlyhal", res.status, code);
  return false;
}
