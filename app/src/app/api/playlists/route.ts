import { cookies } from "next/headers";
import { sql } from "@/lib/db";
import { bad, handler } from "@/lib/api";
import { DEFAULT_LANG, href, isLang } from "@/lib/locales";
import { SITE_URL } from "@/lib/site";
import { cleanCode, fixPlaylists, invitePreview, LIMITS, membership, newCode, playlistsForTitle } from "@/lib/playlists";

const text = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const int = (v: unknown) => { const n = Number(v); if (!Number.isInteger(n) || n <= 0 || n > 2147483647) throw bad("Neplatné číslo"); return n; };
const denied = () => new Response(JSON.stringify({ error: "forbidden" }), { status: 403, headers: { "Content-Type": "application/json" } });

async function nameOf(dev: string, given: unknown) {
  const n = text(given, 24);
  if (n) return n;
  const [a] = await sql<{ name: string | null }[]>`SELECT name FROM accounts WHERE device_id = ${dev}`;
  const first = text(a?.name?.split(" ")[0], 24);
  if (!first) throw bad("Chýba meno");
  return first;
}

/** Playlisty na výber pri titule (?title=ID). */
export const GET = async (req: Request) => {
  const id = Number(new URL(req.url).searchParams.get("title")) || 0;
  return handler(async (dev) => ({ lists: await playlistsForTitle(dev, id ? int(id) : 0) }))(req);
};

/** Všetky zmeny v playlistoch; `action` určuje, čo sa má stať. */
export const POST = handler(async (dev, b) => {
  const action = String(b?.action ?? "");

  if (action === "create") {
    const name = text(b.name, 60);
    if (!name) throw bad("Chýba názov");
    const nick = await nameOf(dev, b.nick);
    const [{ n }] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM playlist_members WHERE device_id = ${dev}`;
    if (n >= LIMITS.playlists) throw bad("limit");
    const id = await sql.begin(async (tx) => {
      const [p] = await tx<{ id: number }[]>`INSERT INTO playlists (code, name) VALUES (${newCode()}, ${name}) RETURNING id`;
      const [m] = await tx<{ id: number }[]>`INSERT INTO playlist_members (playlist_id, device_id, role, name) VALUES (${p.id}, ${dev}, 'owner', ${nick}) RETURNING id`;
      if (b.titleId) await tx`INSERT INTO playlist_items (playlist_id, title_id, added_by) SELECT ${p.id}, id, ${m.id} FROM titles WHERE id = ${int(b.titleId)}`;
      return p.id;
    });
    return { ok: true, id };
  }
  if (action === "join") {
    const p = await invitePreview(cleanCode(b.code), dev);
    if (!p) throw bad("Neplatný kód");
    if (!p.mine) {
      if (p.members.length >= LIMITS.members) throw bad("limit");
      await sql`INSERT INTO playlist_members (playlist_id, device_id, name) VALUES (${p.id}, ${dev}, ${await nameOf(dev, b.nick)}) ON CONFLICT DO NOTHING`;
    }
    return { ok: true, id: p.id };
  }

  const id = int(b?.id);
  const me = await membership(dev, id);
  if (!me) throw denied();
  const owner = me.role === "owner";
  const needOwner = () => { if (!owner) throw denied(); };
  const canAdd = owner || me.members_add;
  const touch = () => sql`UPDATE playlists SET updated_at = now() WHERE id = ${id}`;
  const room = async () => {
    const [{ n }] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM playlist_items WHERE playlist_id = ${id}`;
    if (n >= LIMITS.items) throw bad("limit");
    return LIMITS.items - n;
  };

  switch (action) {
    case "add": {
      if (!canAdd) throw denied();
      await room();
      const r = await sql`INSERT INTO playlist_items (playlist_id, title_id, added_by) SELECT ${id}, id, ${me.id} FROM titles WHERE id = ${int(b.titleId)} ON CONFLICT DO NOTHING RETURNING 1`;
      if (r.length) await touch();
      return { ok: true, added: r.length };
    }
    case "addSaga": {
      if (!canAdd) throw denied();
      const max = await room();
      const r = await sql`INSERT INTO playlist_items (playlist_id, title_id, added_by)
        SELECT ${id}, t.id, ${me.id} FROM sagas s, jsonb_array_elements(s.parts) WITH ORDINALITY p(v, o)
        JOIN titles t ON t.kind = p.v->>'kind' AND t.tmdb_id = (p.v->>'tmdb_id')::int
        WHERE s.id = ${text(b.sagaId, 40)} ORDER BY p.o LIMIT ${max} ON CONFLICT DO NOTHING RETURNING 1`;
      if (r.length) await touch();
      return { ok: true, added: r.length };
    }
    case "remove": {
      // Vlastník odstráni čokoľvek, ostatní to, čo pridali sami.
      const r = await sql`DELETE FROM playlist_items WHERE playlist_id = ${id} AND title_id = ${int(b.titleId)} ${owner ? sql`` : sql`AND added_by = ${me.id}`} RETURNING 1`;
      if (!r.length) throw denied();
      return { ok: true };
    }
    case "vote": {
      const t = int(b.titleId);
      if (b.on) await sql`INSERT INTO playlist_votes (playlist_id, title_id, member_id) SELECT playlist_id, title_id, ${me.id} FROM playlist_items WHERE playlist_id = ${id} AND title_id = ${t} ON CONFLICT DO NOTHING`;
      else await sql`DELETE FROM playlist_votes WHERE playlist_id = ${id} AND title_id = ${t} AND member_id = ${me.id}`;
      return { ok: true };
    }
    case "settings": {
      needOwner();
      const name = text(b.name, 60);
      await sql`UPDATE playlists SET name = coalesce(${name || null}, name), members_add = coalesce(${typeof b.membersAdd === "boolean" ? b.membersAdd : null}, members_add) WHERE id = ${id}`;
      return { ok: true };
    }
    case "kick": {
      needOwner();
      const who = int(b.member);
      if (who === me.id) throw bad("Seba odstrániť nemôžeš");
      // Nový kód: odstránený člen sa starým odkazom nevráti.
      await sql.begin(async (tx) => {
        await tx`DELETE FROM playlist_members WHERE id = ${who} AND playlist_id = ${id}`;
        await tx`UPDATE playlists SET code = ${newCode()} WHERE id = ${id}`;
      });
      return { ok: true };
    }
    case "leave":
      await sql`DELETE FROM playlist_members WHERE id = ${me.id}`;
      await fixPlaylists();
      return { ok: true };
    case "delete":
      needOwner();
      await sql`DELETE FROM playlists WHERE id = ${id}`;
      return { ok: true };
    case "invite": {
      const [p] = await sql<{ code: string }[]>`SELECT code FROM playlists WHERE id = ${id}`;
      const l = (await cookies()).get("lang")?.value;
      return { code: p.code, url: `${SITE_URL}${href(isLang(l) ? l : DEFAULT_LANG, `/playlists?code=${p.code}`)}` };
    }
    default: throw bad("Neznáma akcia");
  }
}, { limit: [120, 60] });
