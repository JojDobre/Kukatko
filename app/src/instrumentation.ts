/**
 * Zahriatie pamäťovej cache: krátko po štarte servera a potom každých 20 minút si web sám
 * vykreslí hlavné stránky (Domov, Katalóg, Rebríčky) vo všetkých jazykoch. Pomalé dopyty
 * nad celým katalógom tak nečakajú na prvého návštevníka. Vypnutie: WARMUP=0.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.WARMUP === "0" || process.env.NODE_ENV !== "production") return;
  const { LANGS, href } = await import("./lib/locales");
  const base = `http://127.0.0.1:${process.env.PORT ?? 3000}`;
  const paths = ["/", "/catalog", "/charts"];
  let running = false;
  const warm = async () => {
    if (running) return;
    running = true;
    try {
      for (const lang of LANGS) {
        for (const p of paths) {
          await fetch(base + href(lang, p), { headers: { cookie: `onb=1; lang=${lang}`, "x-warmup": "1" }, signal: AbortSignal.timeout(30_000) })
            .then((r) => r.arrayBuffer()).catch(() => {});
        }
      }
    } finally { running = false; }
  };
  setTimeout(warm, 4_000).unref?.();
  setInterval(warm, 20 * 60_000).unref?.();
}
