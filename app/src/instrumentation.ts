/**
 * Zahriatie pamäťovej cache: krátko po štarte servera a potom každých 20 minút si web sám
 * vykreslí hlavné stránky (Domov, Katalóg, Rebríčky) pre každý jazyk v jeho krajine, na Slovensku
 * a pre dvojice jazyk + krajina, ktoré ľudia za posledný deň použili (lib/page.ts). Pamäť je spoločná
 * pre web aj API appky, takže pomalé dopyty nečakajú na prvého návštevníka. Vypnutie: WARMUP=0.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.WARMUP === "0" || process.env.NODE_ENV !== "production") return;
  const { DEFAULT_LANG, LANGS, href, isLang, regionOf } = await import("./lib/locales");
  const base = `http://127.0.0.1:${process.env.PORT ?? 3000}`;
  const paths = ["/", "/catalog", "/charts"];
  let running = false;
  const warm = async () => {
    if (running) return;
    running = true;
    try {
      const home = regionOf(DEFAULT_LANG);
      const seen = [...(globalThis.__seenoSeen ?? [])].filter(([, at]) => Date.now() - at < 24 * 3600_000).map(([k]) => k);
      const combos = new Set([...LANGS.map((l) => `${l}:${regionOf(l)}`), ...LANGS.map((l) => `${l}:${home}`), ...seen]);
      for (const c of combos) {
        const [lang, region] = c.split(":");
        if (!isLang(lang)) continue;
        for (const p of paths) {
          await fetch(base + href(lang, p), { headers: { cookie: `onb=1; lang=${lang}; region=${region}`, "x-warmup": "1" }, signal: AbortSignal.timeout(30_000) })
            .then((r) => r.arrayBuffer()).catch(() => {});
        }
      }
    } finally { running = false; }
  };
  setTimeout(warm, 4_000).unref?.();
  setInterval(warm, 20 * 60_000).unref?.();
}
