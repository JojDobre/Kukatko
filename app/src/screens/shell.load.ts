import { cookies } from "next/headers";
import { sql } from "@/lib/db";
import { deviceId, isPremium } from "@/lib/device";
import { addDaysISO, img, todayISO } from "@/lib/format";
import { playEnabled } from "@/lib/google";
import { GLOBAL, REGIONS, regionName, type Lang } from "@/lib/locales";
import { userRegion } from "@/lib/prefs";
import { providerList } from "@/lib/queries";
import { tvHasData } from "@/lib/tvguide";

export async function badgeCount(id: string | null) {
  if (!id) return 0;
  try {
    const today = todayISO();
    const [r] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM follows f JOIN titles t ON t.id = f.title_id
      WHERE f.device_id = ${id} AND t.next_air_date BETWEEN ${today} AND ${addDaysISO(today, 7)}`;
    return r.n;
  } catch { return 0; }
}

/**
 * Údaje pre sprievodcu prvým spustením. Posielame ich len zariadeniu, ktoré ešte nič nenastavilo
 * (žiadna cookie onb, krajina, platformy ani sledovaný titul), ostatným nič navyše.
 */
async function onboardingData(dev: string | null, region: string, lang: Lang) {
  const ck = await cookies();
  const state = ck.get("onb")?.value;
  // „run“ = sprievodca práve beží (užívateľ v ňom mení krajinu alebo platformy), nechávame ho zobrazený.
  if (state !== "run" && (state || ck.get("region") || ck.getAll().some((c) => c.name.startsWith("plats_")))) return null;
  if (dev && state !== "run") {
    const [r] = await sql<{ x: boolean }[]>`SELECT EXISTS (SELECT 1 FROM follows WHERE device_id = ${dev}) AS x`.catch(() => [{ x: false }]);
    if (r?.x) return null;
  }
  const provs = await providerList(region, 3).catch(() => []);
  const regions = REGIONS.filter((c) => c !== GLOBAL).map((code) => ({ code, name: regionName(code, lang) }))
    .sort((x, y) => x.name.localeCompare(y.name, lang));
  return { region, regions, providers: provs.slice(0, 12).map((p) => ({ id: p.id, name: p.name, logo: img(p.logo_path, "w92"), count: p.count })) };
}

/** Údaje okolo obrazoviek (hlavička, menu, sprievodca), rovnaké pre web aj appku. */
export async function loadShell(lang: Lang) {
  const dev = await deviceId();
  const region = await userRegion(lang);
  const [badge, premium, tv, onb] = await Promise.all([badgeCount(dev), isPremium(dev), tvHasData(region).catch(() => false), onboardingData(dev, region, lang)]);
  return { region, badge, premium, canBuy: playEnabled(), tv, onb };
}
export type ShellData = Awaited<ReturnType<typeof loadShell>>;
