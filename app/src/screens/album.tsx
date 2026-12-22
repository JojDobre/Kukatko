import Link from "next/link";
import { RARITIES } from "@/lib/rarity";
import AlbumGrid from "@/components/album/AlbumGrid";
import Poster from "@/components/Poster";
import SagaTiles from "@/components/saga/SagaTiles";
import type { AlbumData } from "./album.load";
import type { ScreenProps } from "./types";

export default function AlbumView({ data, lang, d, h }: ScreenProps<AlbumData>) {
  const { cards, sets, hunt, fol } = data;
  const t = d.album;
  return (
    <div className="bento">
      <section className="tile w4">
        <div><h1 className="sg-h1">{t.title}</h1><p className="muted">{t.intro}</p></div>
        {cards.length ? <AlbumGrid cards={cards} /> : (
          <div className="alempty">
            <span className="alempty-c" aria-hidden="true"><i className="r-rare" /><i className="r-legendary" /><i className="r-uncommon" /></span>
            <b>{t.emptyTitle}</b><p className="muted">{t.emptyText}</p>
            <span className="alempty-a"><Link className="btn" href={h("/profile?import=1")}>{t.importBtn}</Link><Link className="btn soft" href={h("/catalog")}>{t.browse}</Link></span>
          </div>
        )}
      </section>
      {sets.length > 0 && <section className="tile w4"><div className="cathead"><h2>{t.sets}</h2><Link className="slink" href={h("/sagas")}>{d.common.seeAll}</Link></div>
        <SagaTiles rows={sets} lang={lang} done={(s) => ({ w: sets.find((x) => x.id === s.id)!.done, t: s.n })} /></section>}
      {hunt.length > 0 && <section className="tile w4"><div><h2 className="plh2">{t.hunt}</h2><p className="muted">{t.huntText}</p></div>
        <div className="posters rowscroll">{hunt.map((s) => <Poster key={s.id} s={s} lang={lang} followed={fol.has(s.id)} />)}</div></section>}
      <section className="tile w4 alhow">
        <h2 className="plh2">{t.how}</h2><p className="muted">{t.howText}</p>
        <ul>{RARITIES.map((r) => <li key={r}><i className={`rdot r-${r}`} /><span><b>{t.rar[r]}</b> <span className="muted">{t.howRar[r]}</span></span></li>)}</ul>
      </section>
    </div>
  );
}
