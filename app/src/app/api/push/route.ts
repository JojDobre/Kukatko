import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { bad, handler } from "@/lib/api";
import { FCM_PREFIX } from "@/lib/fcm";

/** Verejný VAPID kľúč pre prehliadač (číta sa za behu, nie pri builde). */
export function GET() {
  return NextResponse.json({ key: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null });
}

export const POST = handler(async (dev, b) => {
  // Natívna appka posiela token Firebase (FCM) namiesto prihlásenia prehliadača.
  if (typeof b?.fcm === "string") {
    const t = b.fcm.trim();
    if (!/^[\w:.-]{20,4096}$/.test(t)) throw bad("Neplatný token");
    await sql`INSERT INTO push_subscriptions (endpoint, device_id, p256dh, auth) VALUES (${FCM_PREFIX + t}, ${dev}, '', '')
      ON CONFLICT (endpoint) DO UPDATE SET device_id = EXCLUDED.device_id`;
    return { ok: true };
  }
  const endpoint = String(b?.endpoint ?? "");
  const p256dh = String(b?.keys?.p256dh ?? "");
  const auth = String(b?.keys?.auth ?? "");
  if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000 || !p256dh || !auth) throw bad("Neplatné prihlásenie na upozornenia");
  await sql`INSERT INTO push_subscriptions (endpoint, device_id, p256dh, auth) VALUES (${endpoint}, ${dev}, ${p256dh}, ${auth})
    ON CONFLICT (endpoint) DO UPDATE SET device_id = EXCLUDED.device_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth`;
  return { ok: true };
});

export const DELETE = handler(async (dev, b) => {
  const ep = typeof b?.fcm === "string" ? FCM_PREFIX + b.fcm : String(b?.endpoint ?? "");
  await sql`DELETE FROM push_subscriptions WHERE endpoint = ${ep} AND device_id = ${dev}`;
  return { ok: true };
});
