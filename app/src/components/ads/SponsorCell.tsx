import { img } from "@/lib/format";
import type { Promo } from "@/lib/promo";

/** Sponzorovaný plagát v mriežke katalógu (variant F). Vždy so štítkom „Sponzor“. */
export default function SponsorCell({ p, label }: { p: Promo; label: string }) {
  const src = p.image_url ?? img(p.poster_path, "w342");
  return (
    <a href={`/out/promo/${p.id}`} target="_blank" rel="sponsored noopener" className="ccell ccell-sp">
      <span className="ccell-img">
        {src && <img src={src} alt="" loading="eager" decoding="async" />}
        <span className="sp-tag">{label}</span>
      </span>
      <b>{p.headline}</b>
      {p.body && <small>{p.body}</small>}
    </a>
  );
}
