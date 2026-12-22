/** Zdieľané playlisty: spoločný zoznam titulov pre viac profilov, s hlasovaním a výberom na večer. */
import { randomInt } from "node:crypto";
import { sql } from "./db";
import { card, type Card, type Ctx } from "./queries";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const newCode = () => Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
export const cleanCode = (s: unknown) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
export const LIMITS = { playlists: 50, items: 500, members: 30 };

export type PlTile = { id: number; name: string; items: number; members: string[]; posters: string[]; owner: boolean };
export function myPlaylists(deviceId: string | null): Promise<PlTile[]> {
  if (!deviceId) return Promise.resolve([]);
  return sql<PlTile[]>`
    SELECT p.id, p.name, m.role = 'owner' AS owner,
      (SELECT count(*)::int FROM playlist_items i WHERE i.playlist_id = p.id) AS items,
      ARRAY(SELECT x.name FROM playlist_members x WHERE x.playlist_id = p.id ORDER BY x.id) AS members,
      ARRAY(SELECT t.poster_path FROM playlist_items i JOIN titles t ON t.id = i.title_id
        WHERE i.playlist_id = p.id AND t.poster_path IS NOT NULL ORDER BY i.created_at DESC LIMIT 3) AS posters
    FROM playlist_members m JOIN playlists p ON p.id = m.playlist_id
    WHERE m.device_id = ${deviceId} ORDER BY p.updated_at DESC`;
}

/** Playlisty na výber pri titule: v ktorých už je a do ktorých smie pridávať. */
export function playlistsForTitle(deviceId: string, titleId: number) {
  return sql<{ id: number; name: string; items: number; has: boolean; can: boolean }[]>`
    SELECT p.id, p.name, (SELECT count(*)::int FROM playlist_items i WHERE i.playlist_id = p.id) AS items,
      EXISTS (SELECT 1 FROM playlist_items i WHERE i.playlist_id = p.id AND i.title_id = ${titleId}) AS has,
      (m.role = 'owner' OR p.members_add) AS can
    FROM playlist_members m JOIN playlists p ON p.id = m.playlist_id WHERE m.device_id = ${deviceId} ORDER BY p.updated_at DESC`;
}

export type Me = { id: number; role: "owner" | "member"; members_add: boolean };
/** Členstvo zariadenia v playliste (null = nemá prístup). */
export async function membership(deviceId: string | null, playlistId: number): Promise<Me | null> {
  if (!deviceId || !Number.isInteger(playlistId) || playlistId <= 0 || playlistId > 2147483647) return null;
  const [m] = await sql<Me[]>`SELECT m.id, m.role, p.members_add FROM playlist_members m JOIN playlists p ON p.id = m.playlist_id
    WHERE m.playlist_id = ${playlistId} AND m.device_id = ${deviceId}`;
  return m ?? null;
}

export type PlItem = Card & { votes: number; voted: boolean; by: number | null; seen: number[]; have: number[] };
export type PlMember = { id: number; name: string; owner: boolean; picture: string | null; plats: boolean };

export async function getPlaylist(c: Ctx, me: Me, id: number) {
  const [[p], members, items, seen, have] = await Promise.all([
    sql<{ id: number; name: string; code: string; members_add: boolean }[]>`SELECT id, name, code, members_add FROM playlists WHERE id = ${id}`,
    sql<PlMember[]>`SELECT m.id, m.name, m.role = 'owner' AS owner, a.picture,
        coalesce(jsonb_array_length(d.platforms->d.region), 0) > 0 AS plats
      FROM playlist_members m JOIN devices d ON d.id = m.device_id LEFT JOIN accounts a ON a.device_id = m.device_id
      WHERE m.playlist_id = ${id} ORDER BY m.role = 'owner' DESC, m.id`,
    sql<(Card & { votes: number; voted: boolean; by: number | null })[]>`SELECT ${card(c)}, i.added_by AS by,
        (SELECT count(*)::int FROM playlist_votes v WHERE v.playlist_id = i.playlist_id AND v.title_id = i.title_id) AS votes,
        EXISTS (SELECT 1 FROM playlist_votes v WHERE v.playlist_id = i.playlist_id AND v.title_id = i.title_id AND v.member_id = ${me.id}) AS voted
      FROM playlist_items i JOIN titles t ON t.id = i.title_id WHERE i.playlist_id = ${id}
      ORDER BY votes DESC, i.created_at DESC`,
    // Kto z členov titul už videl (alebo začal pozerať).
    sql<{ t: number; m: number }[]>`SELECT DISTINCT i.title_id AS t, m.id AS m FROM playlist_items i
      JOIN playlist_members m ON m.playlist_id = i.playlist_id JOIN watched w ON w.device_id = m.device_id AND w.title_id = i.title_id
      WHERE i.playlist_id = ${id}`,
    // Kto má platformu, na ktorej titul beží (v krajine člena, bez kúpy a požičania).
    sql<{ t: number; m: number }[]>`SELECT i.title_id AS t, m.id AS m FROM playlist_items i JOIN titles t ON t.id = i.title_id
      JOIN playlist_members m ON m.playlist_id = i.playlist_id JOIN devices d ON d.id = m.device_id
      WHERE i.playlist_id = ${id} AND EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(t.providers->d.region, '[]')) x
        WHERE coalesce(x->>'type', '') NOT IN ('buy', 'rent') AND coalesce(d.platforms->d.region, '[]') @> (x->'id'))`,
  ]);
  const group = (rows: { t: number; m: number }[]) => {
    const out = new Map<number, number[]>();
    for (const r of rows) out.set(r.t, [...(out.get(r.t) ?? []), r.m]);
    return out;
  };
  const s = group(seen), h = group(have);
  return { ...p, members, items: items.map((i): PlItem => ({ ...i, seen: s.get(i.id) ?? [], have: h.get(i.id) ?? [] })) };
}

/** Náhľad pozvánky pre toho, kto ešte nie je členom (len názov, mená a počet). */
export async function invitePreview(code: string, deviceId: string | null) {
  if (code.length !== 8) return null;
  const [r] = await sql<{ id: number; name: string; items: number; members: string[]; mine: boolean; posters: string[] }[]>`
    SELECT p.id, p.name, (SELECT count(*)::int FROM playlist_items i WHERE i.playlist_id = p.id) AS items,
      ARRAY(SELECT m.name FROM playlist_members m WHERE m.playlist_id = p.id ORDER BY m.id) AS members,
      ARRAY(SELECT t.poster_path FROM playlist_items i JOIN titles t ON t.id = i.title_id
        WHERE i.playlist_id = p.id AND t.poster_path IS NOT NULL ORDER BY i.created_at DESC LIMIT 3) AS posters,
      ${deviceId ? sql`EXISTS (SELECT 1 FROM playlist_members m WHERE m.playlist_id = p.id AND m.device_id = ${deviceId})` : sql`false`} AS mine
    FROM playlists p WHERE p.code = ${code}`;
  return r ?? null;
}

/** Playlist bez vlastníka dostane najstarší člen, prázdny (bez členov) sa zmaže. Po odchode alebo zmazaní účtu. */
export async function fixPlaylists() {
  await sql`DELETE FROM playlists p WHERE NOT EXISTS (SELECT 1 FROM playlist_members m WHERE m.playlist_id = p.id)`;
  await sql`UPDATE playlist_members SET role = 'owner' WHERE id IN (
    SELECT min(m.id) FROM playlist_members m GROUP BY m.playlist_id HAVING NOT bool_or(m.role = 'owner'))`;
}
