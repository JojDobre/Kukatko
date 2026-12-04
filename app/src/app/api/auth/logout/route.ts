import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { sql } from "@/lib/db";
import { DEVICE_COOKIE, isUuid } from "@/lib/device";
import { deviceCookie } from "@/lib/merge";
import { SITE_URL } from "@/lib/site";

/** Odhlásenie: údaje ostanú v účte, tento prehliadač dostane nové prázdne zariadenie. */
export async function POST() {
  const jar = await cookies();
  const dev = jar.get(DEVICE_COOKIE)?.value;
  const bid = jar.get("bid")?.value;
  if (isUuid(dev) && isUuid(bid)) await sql`DELETE FROM account_logins l USING accounts a WHERE l.account_id = a.id AND a.device_id = ${dev} AND l.browser = ${bid}`;
  const res = NextResponse.json({ ok: true });
  res.cookies.set(DEVICE_COOKIE, crypto.randomUUID(), deviceCookie(SITE_URL.startsWith("https")));
  return res;
}
