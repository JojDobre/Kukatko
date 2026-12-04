import Link from "next/link";
import { cookies } from "next/headers";
import { dict } from "@/lib/i18n";
import { DEFAULT_LANG, href, isLang } from "@/lib/locales";
import { trending } from "@/lib/queries";
import { userRegion } from "@/lib/prefs";
import Poster from "@/components/Poster";
import { Film, Home, Search } from "@/components/icons";

export default async function NotFound() {
  const c = (await cookies()).get("lang")?.value;
  const lang = isLang(c) ? c : DEFAULT_LANG;
  const d = dict(lang);
  const n = d.notFound;
  const popular = await trending({ lang, region: await userRegion(lang) }, null, 6).catch(() => []);
  return (
    <div className="bento">
      <div className="tile w4 nf">
        <b className="nf-404" aria-hidden="true">404</b>
        <h1>{n.title}</h1>
        <p className="muted">{n.text}</p>
        <form className="search nf-search" role="search" action={href(lang, "/search")}>
          <Search /><input name="q" type="search" placeholder={n.searchPh} aria-label={n.searchPh} />
        </form>
        <div className="nf-acts">
          <Link className="btn soft" href={href(lang, "/")}><Home />{n.home}</Link>
          <Link className="btn soft" href={href(lang, "/catalog")}><Film />{n.catalog}</Link>
        </div>
      </div>
      {popular.length > 0 && (
        <div className="tile w4">
          <div className="lbl"><span>{n.popular}</span></div>
          <div className="posters">{popular.map((s) => <Poster key={s.id} s={s} lang={lang} followed={false} />)}</div>
        </div>
      )}
    </div>
  );
}
