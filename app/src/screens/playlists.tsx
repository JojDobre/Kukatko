import Link from "next/link";
import { img } from "@/lib/format";
import { plural } from "@/lib/i18n";
import { CodeForm, CreateForm, JoinForm } from "@/components/playlists/PlaylistForms";
import type { PlaylistsData } from "./playlists.load";
import type { ScreenProps } from "./types";

const Fan = ({ posters }: { posters: string[] }) => <span className="sgt-fan sm" aria-hidden="true">{posters.length ? posters.map((x, i) => <img key={x} src={img(x, "w185")!} alt="" className={`f${i}`} />) : <span className="f0 blank" />}</span>;

export default function PlaylistsView({ data, lang, d, h }: ScreenProps<PlaylistsData>) {
  const { lists, nick, invite, invalid } = data;
  const t = d.pl;
  if (invite) return (
    <div className="bento">
      <section className="tile w4 plinv">
        <Fan posters={invite.posters} />
        <small className="muted">{t.joinTitle}</small>
        <h1 className="sg-h1">{invite.name}</h1>
        <p className="muted">{invite.members.join(", ")} · {plural(t.titles, invite.items, lang)}</p>
        <JoinForm code={invite.code} nick={nick} />
      </section>
    </div>
  );
  return (
    <div className="bento">
      <section className="tile w4">
        <div><h1 className="sg-h1">{t.title}</h1><p className="muted">{t.intro}</p></div>
        {invalid && <p className="errbox">{t.invalid}</p>}
        {lists.length ? (
          <div className="pllist">
            {lists.map((l) => (
              <Link key={l.id} href={h(`/playlist/${l.id}`)} className="plrow">
                <Fan posters={l.posters} />
                <span className="trow-info"><b className="trow-name">{l.name}</b><span className="trow-meta">{plural(t.titles, l.items, lang)}</span><span className="trow-meta">{l.members.slice(0, 4).join(", ")}{l.members.length > 4 ? ` +${l.members.length - 4}` : ""}</span></span>
                <span className="wl-chev" aria-hidden="true">›</span>
              </Link>
            ))}
          </div>
        ) : <p>{t.empty}</p>}
      </section>
      <section className="tile w2"><h2 className="plh2">{t.new}</h2><CreateForm nick={nick} /></section>
      <section className="tile w2"><h2 className="plh2">{t.haveCode}</h2><CodeForm /></section>
    </div>
  );
}
