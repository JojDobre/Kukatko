import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { bad, handler } from "@/lib/api";
import { fixPlaylists } from "@/lib/playlists";
import { setDevice } from "@/lib/merge";
import { SITE_URL } from "@/lib/site";

/**
 * Trvalé zmazanie účtu a všetkých údajov tohto zariadenia (požiadavka Google Play).
 * Zmaže účet Google (meno, e-mail, fotka), zariadenie a cez ON DELETE CASCADE aj
 * sledované, pozreté, hodnotenia, recenzie, push odbery, album, členstvo v playlistoch, „Chcem vidieť“ atď.
 * Predplatné v Google Play sa tým nezruší, to musí používateľ zrušiť v Play.
 */
export const POST = handler(async (dev, b) => {
  if (b?.confirm !== true) throw bad("Chýba potvrdenie");
  await sql.begin(async (tx) => {
    await tx`DELETE FROM accounts WHERE device_id = ${dev}`;
    await tx`DELETE FROM devices WHERE id = ${dev}`;
  });
  await fixPlaylists();
  const res = NextResponse.json({ ok: true });
  setDevice(res, crypto.randomUUID(), SITE_URL.startsWith("https"));
  return res;
}, { limit: [5, 600] });
