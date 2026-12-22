import { redirect } from "next/navigation";
import { deviceId } from "@/lib/device";
import { getPlaylist, membership } from "@/lib/playlists";
import type { RouteParams, ScreenBase } from "./types";

export async function loadPlaylist({ ctx, h }: ScreenBase, params: RouteParams) {
  const id = Number(params.id);
  const me = await membership(await deviceId(), id);
  if (!me) redirect(h("/playlists"));
  return { ...(await getPlaylist(ctx, me, id)), me: { id: me.id, owner: me.role === "owner" } };
}
export type PlaylistData = Awaited<ReturnType<typeof loadPlaylist>>;
