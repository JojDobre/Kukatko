import { redirect } from "next/navigation";
import { deviceId } from "@/lib/device";
import { deviceProfile } from "@/lib/features";
import { cleanCode, invitePreview, myPlaylists } from "@/lib/playlists";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

export async function loadPlaylists({ h }: ScreenBase, _p: RouteParams, sp: SearchParams) {
  const dev = await deviceId();
  const code = cleanCode(sp.code);
  const [lists, me, inv] = await Promise.all([myPlaylists(dev), dev ? deviceProfile(dev) : null, code ? invitePreview(code, dev) : null]);
  if (inv?.mine) redirect(h(`/playlist/${inv.id}`));
  // Id playlistu nečlenovi nedávame, stačí mu kód.
  const invite = inv ? { code, name: inv.name, items: inv.items, members: inv.members, posters: inv.posters } : null;
  return { lists, nick: me?.name?.split(" ")[0] ?? "", invite, invalid: !!code && !inv };
}
export type PlaylistsData = Awaited<ReturnType<typeof loadPlaylists>>;
