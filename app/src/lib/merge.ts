import { sql } from "./db";


/**
 * Zlúči všetky údaje zariadenia `src` do zariadenia `target` a `src` zmaže.
 * Používa ho prenos kódom aj prihlásenie cez Google na ďalšom zariadení.
 */
export async function mergeDevice(src: string, target: string) {
  if (src === target) return;
  await sql.begin(async (tx) => {
    await tx`INSERT INTO devices (id) VALUES (${target}) ON CONFLICT DO NOTHING`;
    await tx`INSERT INTO follows (device_id, title_id, created_at) SELECT ${target}, title_id, created_at FROM follows WHERE device_id = ${src} ON CONFLICT DO NOTHING`;
    await tx`INSERT INTO watched (device_id, title_id, season, episode, created_at) SELECT ${target}, title_id, season, episode, created_at FROM watched WHERE device_id = ${src} ON CONFLICT DO NOTHING`;
    const touched = await tx<{ title_id: number }[]>`INSERT INTO ratings (device_id, title_id, value, created_at)
      SELECT ${target}, title_id, value, created_at FROM ratings WHERE device_id = ${src} ON CONFLICT DO NOTHING RETURNING title_id`;
    await tx`UPDATE reviews r SET device_id = ${target} WHERE r.device_id = ${src}
      AND NOT EXISTS (SELECT 1 FROM reviews x WHERE x.device_id = ${target} AND x.title_id = r.title_id AND x.season = r.season AND x.episode = r.episode)`;
    await tx`INSERT INTO episode_ratings (device_id, title_id, season, episode, value, created_at)
      SELECT ${target}, title_id, season, episode, value, created_at FROM episode_ratings WHERE device_id = ${src} ON CONFLICT DO NOTHING`;
    await tx`INSERT INTO want (device_id, title_id, created_at) SELECT ${target}, title_id, created_at FROM want WHERE device_id = ${src} ON CONFLICT DO NOTHING`;
    await tx`INSERT INTO favorites (device_id, title_id, created_at) SELECT ${target}, title_id, created_at FROM favorites WHERE device_id = ${src} ON CONFLICT DO NOTHING`;
    await tx`INSERT INTO hidden (device_id, title_id, created_at) SELECT ${target}, title_id, created_at FROM hidden WHERE device_id = ${src} ON CONFLICT DO NOTHING`;
    await tx`INSERT INTO album_cards (device_id, title_id, earned_at) SELECT ${target}, title_id, earned_at FROM album_cards WHERE device_id = ${src} ON CONFLICT DO NOTHING`;
    // Playlisty: kde sú členmi obe zariadenia, ostane to cieľové (vlastníctvo, hlasy a pridané tituly sa prenesú).
    await tx`UPDATE playlist_members m SET device_id = ${target} WHERE m.device_id = ${src}
      AND NOT EXISTS (SELECT 1 FROM playlist_members x WHERE x.device_id = ${target} AND x.playlist_id = m.playlist_id)`;
    await tx`INSERT INTO playlist_votes (playlist_id, title_id, member_id) SELECT v.playlist_id, v.title_id, b.id FROM playlist_votes v
      JOIN playlist_members a ON a.id = v.member_id AND a.device_id = ${src} JOIN playlist_members b ON b.playlist_id = a.playlist_id AND b.device_id = ${target} ON CONFLICT DO NOTHING`;
    await tx`UPDATE playlist_items i SET added_by = b.id FROM playlist_members a JOIN playlist_members b ON b.playlist_id = a.playlist_id AND b.device_id = ${target}
      WHERE a.device_id = ${src} AND i.added_by = a.id`;
    await tx`UPDATE playlist_members b SET role = 'owner' FROM playlist_members a WHERE a.device_id = ${src} AND a.role = 'owner' AND b.playlist_id = a.playlist_id AND b.device_id = ${target}`;
    await tx`UPDATE push_subscriptions SET device_id = ${target} WHERE device_id = ${src}`;
    // Účet zariadenia ide s údajmi (ak cieľ ešte účet nemá).
    await tx`UPDATE accounts SET device_id = ${target} WHERE device_id = ${src}
      AND NOT EXISTS (SELECT 1 FROM accounts WHERE device_id = ${target})`;
    const [s] = await tx<{ premium_until: Date | null; play_token: string | null; play_product: string | null; platforms: Record<string, unknown> | null }[]>`
      SELECT premium_until, play_token, play_product, platforms FROM devices WHERE id = ${src}`;
    const old = await tx<{ title_id: number }[]>`SELECT title_id FROM ratings WHERE device_id = ${src}`;
    await tx`DELETE FROM devices WHERE id = ${src}`;
    if (s) {
      // Prémium: platí to dlhšie; predplatné Google Play sa prenesie, ak ho cieľ ešte nemá.
      await tx`UPDATE devices SET
          premium_until = GREATEST(premium_until, ${s.premium_until}),
          play_token = COALESCE(play_token, ${s.play_token}),
          play_product = CASE WHEN play_token IS NULL THEN ${s.play_product} ELSE play_product END,
          platforms = ${sql.json((s.platforms ?? {}) as never)}::jsonb || platforms
        WHERE id = ${target}`;
    }
    const ids = [...new Set([...touched, ...old].map((r) => r.title_id))];
    await tx`UPDATE episodes e SET (user_avg, user_count) = (SELECT avg(value)::real, count(*)::int FROM episode_ratings r
      WHERE r.title_id = e.title_id AND r.season = e.season AND r.episode = e.episode)
      WHERE e.user_count > 0 OR (e.title_id, e.season, e.episode) IN (SELECT title_id, season, episode FROM episode_ratings WHERE device_id = ${target})`;
    if (ids.length) await tx`UPDATE titles t SET (user_avg, user_count) = (SELECT avg(value)::real, count(*)::int FROM ratings r WHERE r.title_id = t.id)
      WHERE t.id = ANY(${ids}::int[])`;
  });
}

/**
 * Platformy (a krajina) uložené pri účte: po prihlásení ich nastavíme aj v prehliadači či appke
 * (napr. nová inštalácia appky po prihlásení do účtu z webu). Pri zlúčení má prednosť účet.
 */
export async function devicePrefs(id: string) {
  const [r] = await sql<{ platforms: Record<string, unknown> | null }[]>`SELECT platforms FROM devices WHERE id = ${id}`.catch(() => []);
  const all = r?.platforms ?? {};
  const plats: Record<string, string> = {};
  for (const [k, v] of Object.entries(all)) {
    if (!/^[A-Z]{2,6}$/.test(k) || !Array.isArray(v)) continue;
    const ids = v.map(Number).filter((n) => Number.isInteger(n) && n > 0);
    if (ids.length) plats[k] = ids.join(".");
  }
  const region = typeof all._region === "string" && /^[A-Z]{2,6}$/.test(all._region) ? all._region : null;
  return { plats, region };
}

/** Cookie s id zariadenia (2 roky, len pre server). */
export const deviceCookie = (secure: boolean) => ({ httpOnly: true, sameSite: "lax" as const, path: "/", maxAge: 60 * 60 * 24 * 365 * 2, secure });

/**
 * Nastaví zariadenie odpovedi: cookie pre web a hlavička pre natívnu appku
 * (tá cookies zo servera nedostane, id si uloží sama).
 */
export function setDevice(res: { cookies: { set(n: string, v: string, o: object): unknown }; headers: Headers }, id: string, secure: boolean) {
  res.cookies.set("kid", id, deviceCookie(secure));
  res.headers.set("x-app-kid", id);
}
