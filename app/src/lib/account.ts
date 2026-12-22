import { sql } from "./db";
import { mergeDevice } from "./merge";
import type { GoogleUser } from "./google";

export type Account = { id: string; email: string | null; name: string | null; picture: string | null; devices: number };

/** Účet, ku ktorému patrí toto zariadenie (alebo null). */
export async function currentAccount(deviceId: string | null): Promise<Account | null> {
  if (!deviceId) return null;
  const [a] = await sql<Account[]>`SELECT a.id, a.email, a.name, a.picture,
      (SELECT count(*)::int FROM account_logins l WHERE l.account_id = a.id AND l.last_seen > now() - interval '90 days') AS devices
    FROM accounts a WHERE a.device_id = ${deviceId}`;
  return a ?? null;
}

/**
 * Prihlásenie: nájde alebo založí účet. Ak už účet má svoje zariadenie, údaje z tohto prehliadača sa doň zlúčia
 * a vráti sa id zariadenia, ktoré má prehliadač odteraz používať.
 */
export async function loginWithGoogle(u: GoogleUser, deviceId: string, browser: string): Promise<string> {
  const [acc] = await sql<{ id: string; device_id: string | null }[]>`
    INSERT INTO accounts (google_sub, email, name, picture) VALUES (${u.sub}, ${u.email}, ${u.name}, ${u.picture})
    ON CONFLICT (google_sub) DO UPDATE SET email = COALESCE(EXCLUDED.email, accounts.email), name = EXCLUDED.name,
      picture = EXCLUDED.picture, last_login = now()
    RETURNING id, device_id`;
  let target = acc.device_id;
  if (!target) {
    // Prvé prihlásenie: toto zariadenie sa stáva zariadením účtu (ak ho už nemá iný účet).
    const [own] = await sql<{ id: string }[]>`SELECT id FROM accounts WHERE device_id = ${deviceId}`;
    if (own && own.id !== acc.id) {
      target = crypto.randomUUID();
      await sql`INSERT INTO devices (id) VALUES (${target})`;
    } else target = deviceId;
    await sql`UPDATE accounts SET device_id = ${target} WHERE id = ${acc.id}`;
  } else if (target !== deviceId) {
    // Zariadenie patrí inému účtu? Potom ho nezlučujeme, len prepneme.
    const [own] = await sql<{ id: string }[]>`SELECT id FROM accounts WHERE device_id = ${deviceId}`;
    if (!own) await mergeDevice(deviceId, target);
  }
  await sql`INSERT INTO account_logins (account_id, browser) VALUES (${acc.id}, ${browser})
    ON CONFLICT (account_id, browser) DO UPDATE SET last_seen = now()`;
  return target;
}

/** Počty do karty profilu. */
export async function deviceCounts(deviceId: string | null) {
  if (!deviceId) return { follows: 0, want: 0, ratings: 0, cards: 0, playlists: 0 };
  const [r] = await sql<{ follows: number; want: number; ratings: number; cards: number; playlists: number }[]>`SELECT
    (SELECT count(*)::int FROM follows WHERE device_id = ${deviceId}) AS follows,
    (SELECT count(*)::int FROM want WHERE device_id = ${deviceId}) AS want,
    (SELECT count(*)::int FROM ratings WHERE device_id = ${deviceId}) AS ratings,
    (SELECT count(*)::int FROM album_cards WHERE device_id = ${deviceId}) AS cards,
    (SELECT count(*)::int FROM playlist_members WHERE device_id = ${deviceId}) AS playlists`;
  return r;
}
