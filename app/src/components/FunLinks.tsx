import Link from "next/link";
import { dict } from "@/lib/i18n";
import { href, type Lang } from "@/lib/locales";
import { Cards, Layers, ListPlus } from "./icons";

/** Playlisty, série a album: vstup zo Sledujem (riadky zoznamu .wl-acts). */
export default function FunLinks({ lang }: { lang: Lang }) {
  const d = dict(lang);
  return (
    <>
      {([["/playlists", d.pl, <ListPlus key="p" />, "#FF5A1F"], ["/sagas", d.saga, <Layers key="s" />, "#1399C6"], ["/album", d.album, <Cards key="a" />, "#B7791F"]] as const).map(([to, t, icon, c]) => (
        <Link key={to} href={href(lang, to)} className="wl-act">
          <span className="wl-aic" style={{ ["--c" as string]: c }}>{icon}</span>
          <span className="wl-tt"><b>{t.title}</b><small>{t.sub}</small></span>
          <span className="wl-chev" aria-hidden="true">›</span>
        </Link>
      ))}
    </>
  );
}
