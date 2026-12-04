import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import QRCode from "qrcode";
import { randomInt } from "node:crypto";
import { sql } from "@/lib/db";
import { handler } from "@/lib/api";
import { DEVICE_COOKIE, ensureDevice } from "@/lib/device";
import { DEFAULT_LANG, href, isLang } from "@/lib/locales";
import { SITE_URL } from "@/lib/site";
import { deviceCookie, mergeDevice } from "@/lib/merge";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // bez 0/O a 1/I, aby sa nepomýlili

/** Vytvorí kód (platí 15 minút) a QR kód s odkazom. */
export const POST = handler(async (dev) => {
  await sql`DELETE FROM transfer_codes WHERE device_id = ${dev} OR expires_at < now()`;
  let code = "";
  for (let i = 0; i < 5; i++) {
    code = Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
    const r = await sql`INSERT INTO transfer_codes (code, device_id, expires_at) VALUES (${code}, ${dev}, now() + interval '15 minutes')
      ON CONFLICT DO NOTHING RETURNING 1`;
    if (r.length) break;
  }
  const l = (await cookies()).get("lang")?.value;
  const url = `${SITE_URL}${href(isLang(l) ? l : DEFAULT_LANG, `/transfer?code=${code}`)}`;
  const qr = await QRCode.toDataURL(url, { margin: 1, width: 336, errorCorrectionLevel: "M" });
  return { code, url, qr };
});

/** Použije kód: toto zariadenie prevezme identitu pôvodného a pridá k nej svoje údaje. */
export async function PUT(req: Request) {
  try {
    const dev = await ensureDevice();
    const { code } = await req.json().catch(() => ({}));
    const clean = String(code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const [row] = await sql<{ device_id: string }[]>`DELETE FROM transfer_codes WHERE code = ${clean} AND expires_at > now() RETURNING device_id`;
    if (!row) return NextResponse.json({ error: "invalid" }, { status: 400 });
    const target = row.device_id;
    await mergeDevice(dev, target);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(DEVICE_COOKIE, target, deviceCookie(SITE_URL.startsWith("https")));
    return res;
  } catch (e) {
    if (e instanceof Response) return e;
    console.error(e);
    return NextResponse.json({ error: "Niečo sa pokazilo" }, { status: 500 });
  }
}
