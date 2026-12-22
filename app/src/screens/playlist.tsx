import PlaylistBoard from "@/components/playlists/PlaylistBoard";
import type { PlaylistData } from "./playlist.load";
import type { ScreenProps } from "./types";

export default function PlaylistView({ data }: ScreenProps<PlaylistData>) {
  return <div className="bento"><PlaylistBoard data={data} /></div>;
}
