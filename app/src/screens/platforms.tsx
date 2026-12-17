import Link from "next/link";
import { fmt } from "@/lib/i18n";
import { hue, img } from "@/lib/format";
import { regionName } from "@/lib/locales";
import { platformStyle } from "@/lib/platforms";
import PlatformPicker from "@/components/PlatformPicker";
import type { PlatformsData } from "./platforms.load";
import type { ScreenProps } from "./types";


export default function PlatformsView({ data, lang, d, ctx, h }: ScreenProps<PlatformsData>) {
  const { t, provs, allProvs, mine, counts, tops, order } = data;

  return (
    <div className="bento">
      <section className="tile w4" style={{ gap: 4 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800 }}>{t.title}</h1>
        <p className="muted" style={{ fontSize: 13.5 }}>{fmt(t.sub, { r: regionName(ctx.region, lang) })}</p>
      </section>
      <div className="pcards">
        {order.map((i) => {
          const p = provs[i];
          const st = platformStyle(p.name);
          const n = counts[p.id] ?? 0;
          const isMine = mine.includes(p.id);
          return (
            <Link key={p.id} href={h(`/platform/${p.slug}`)} className="tile pcard3" style={{ ["--pc" as string]: st.color }}>
              {isMine && <span className="pcard3-mine" aria-label={t.mine}>✓</span>}
              <span className="pcard3-logo">{p.logo_path ? <img src={img(p.logo_path, "w92")!} alt="" /> : st.short}</span>
              <b>{p.name}</b>
              <small>{p.count} {t.inCatalog}</small>
              {n > 0 && <small className="pcard3-new">{fmt(t.newN, { n })}</small>}
              <span className="pcard3-fan" aria-hidden="true">
                {tops[i].slice(0, 3).reverse().map((s, k) => (
                  <span key={s.id} style={{ right: 10 + k * 22, transform: `rotate(${[6, 0, -6][k]}deg)` }}>
                    {s.poster_path ? <img src={img(s.poster_path, "w92")!} alt="" loading="lazy" /> : <i style={{ background: `hsl(${hue(s.id)} 60% 40%)` }} />}
                  </span>
                ))}
              </span>
            </Link>
          );
        })}
      </div>
      <PlatformPicker region={ctx.region} selected={mine}
        provs={allProvs.map((p) => { const st = platformStyle(p.name); return { id: p.id, name: p.name, logo: img(p.logo_path, "w92"), color: st.color, short: st.short }; })} />
    </div>
  );

}
