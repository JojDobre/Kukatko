import { createSign, randomBytes, createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { SITE_URL } from "./site";

/* ---------------- Prihlásenie cez Google (OAuth 2.0 + OpenID Connect) ---------------- */

export const googleLoginEnabled = () => !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET;
export const REDIRECT_PATH = "/api/auth/google/callback";
const b64url = (b: Buffer) => b.toString("base64url");

/** Adresa, na ktorú pošleme užívateľa (s ochranou state + PKCE). */
export function authStart() {
  const state = b64url(randomBytes(24));
  const verifier = b64url(randomBytes(32));
  const challenge = b64url(createHash("sha256").update(verifier).digest());
  const q = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: SITE_URL + REDIRECT_PATH, response_type: "code",
    scope: "openid email profile", state, code_challenge: challenge, code_challenge_method: "S256", prompt: "select_account",
  });
  return { url: `https://accounts.google.com/o/oauth2/v2/auth?${q}`, state, verifier };
}

export type GoogleUser = { sub: string; email: string | null; name: string | null; picture: string | null };

/** Vymení kód za id_token. Token prišiel priamo od Google cez HTTPS, preto stačí skontrolovať jeho údaje. */
export async function authFinish(code: string, verifier: string): Promise<GoogleUser> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code, code_verifier: verifier, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: SITE_URL + REDIRECT_PATH, grant_type: "authorization_code",
    }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.id_token) throw new Error(`Google token ${res.status}: ${j.error ?? ""}`);
  const p = JSON.parse(Buffer.from(String(j.id_token).split(".")[1], "base64url").toString("utf8"));
  if (p.aud !== process.env.GOOGLE_CLIENT_ID || !["accounts.google.com", "https://accounts.google.com"].includes(p.iss) || p.exp * 1000 < Date.now()) {
    throw new Error("Neplatný id_token");
  }
  return { sub: String(p.sub), email: p.email_verified ? p.email ?? null : null, name: p.name ?? null, picture: p.picture ?? null };
}

/* ---------------- Google Play: overenie predplatného ---------------- */

export const PLAY_PRODUCT = () => process.env.PLAY_PRODUCT_ID ?? "premium";
export const playPackage = () => process.env.TWA_PACKAGE ?? "";
export const playEnabled = () => process.env.PREMIUM_ENABLED === "true" && !!playPackage() && !!serviceAccount();

type SA = { client_email: string; private_key: string };
let saCache: SA | null | undefined;
/** Servisný účet z GOOGLE_PLAY_SERVICE_ACCOUNT (cesta k JSON súboru alebo JSON v base64). */
function serviceAccount(): SA | null {
  if (saCache !== undefined) return saCache;
  const v = process.env.GOOGLE_PLAY_SERVICE_ACCOUNT?.trim();
  try {
    const raw = !v ? null : v.startsWith("{") ? v : v.endsWith(".json") ? readFileSync(v, "utf8") : Buffer.from(v, "base64").toString("utf8");
    saCache = raw ? (JSON.parse(raw) as SA) : null;
  } catch (e) {
    console.error("GOOGLE_PLAY_SERVICE_ACCOUNT sa nedá načítať", e);
    saCache = null;
  }
  return saCache;
}

let tokenCache: { token: string; exp: number } | null = null;
async function playToken() {
  if (tokenCache && tokenCache.exp > Date.now() + 60_000) return tokenCache.token;
  const sa = serviceAccount();
  if (!sa) throw new Error("Chýba servisný účet Google Play");
  const now = Math.floor(Date.now() / 1000);
  const enc = (o: object) => b64url(Buffer.from(JSON.stringify(o)));
  const unsigned = `${enc({ alg: "RS256", typ: "JWT" })}.${enc({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/androidpublisher", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 })}`;
  const sig = createSign("RSA-SHA256").update(unsigned).sign(sa.private_key);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${b64url(sig)}` }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(`Play token ${res.status}: ${j.error ?? ""}`);
  tokenCache = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return tokenCache.token;
}

const API = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications";

export type PlaySub = { active: boolean; until: Date | null; product: string | null; acknowledged: boolean; linked: string | null };

/** Stav predplatného podľa tokenu nákupu (purchases.subscriptionsv2). */
export async function playSubscription(token: string): Promise<PlaySub | null> {
  const res = await fetch(`${API}/${encodeURIComponent(playPackage())}/purchases/subscriptionsv2/tokens/${encodeURIComponent(token)}`, {
    headers: { Authorization: `Bearer ${await playToken()}` },
  });
  if (res.status === 404 || res.status === 400 || res.status === 410) return null;
  const j = await res.json();
  if (!res.ok) throw new Error(`Play ${res.status}: ${j.error?.message ?? ""}`);
  const items: { productId?: string; expiryTime?: string }[] = j.lineItems ?? [];
  const best = items.map((i) => ({ product: i.productId ?? null, until: i.expiryTime ? new Date(i.expiryTime) : null }))
    .sort((a, b) => (b.until?.getTime() ?? 0) - (a.until?.getTime() ?? 0))[0];
  const state: string = j.subscriptionState ?? "";
  const valid = ["SUBSCRIPTION_STATE_ACTIVE", "SUBSCRIPTION_STATE_IN_GRACE_PERIOD", "SUBSCRIPTION_STATE_CANCELED"].includes(state);
  return {
    active: valid && !!best?.until && best.until > new Date(),
    until: best?.until ?? null, product: best?.product ?? null,
    acknowledged: j.acknowledgementState === "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED", linked: j.linkedPurchaseToken ?? null,
  };
}

/** Potvrdenie nákupu (inak ho Google do 3 dní vráti). */
export async function playAcknowledge(product: string, token: string) {
  const res = await fetch(`${API}/${encodeURIComponent(playPackage())}/purchases/subscriptions/${encodeURIComponent(product)}/tokens/${encodeURIComponent(token)}:acknowledge`, {
    method: "POST", headers: { Authorization: `Bearer ${await playToken()}`, "Content-Type": "application/json" }, body: "{}",
  });
  if (!res.ok && res.status !== 400) throw new Error(`Play acknowledge ${res.status}`);
}

/** Odkaz na appku v obchode Google Play. */
export const playStoreUrl = () => (playPackage() ? `https://play.google.com/store/apps/details?id=${playPackage()}` : null);
/** Správa predplatného v Google Play. */
export const playManageUrl = () => `https://play.google.com/store/account/subscriptions?package=${playPackage()}&sku=${PLAY_PRODUCT()}`;
