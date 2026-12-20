import { cookies } from "next/headers";
import { isRegion, regionOf, type Lang } from "./locales";
import { providerAliases } from "./sync";

/** Krajina užívateľa: vlastná voľba (cookie „region“), inak podľa jazyka stránky. */
export async function userRegion(lang: Lang): Promise<string> {
  const v = (await cookies()).get("region")?.value;
  return isRegion(v) ? v : regionOf(lang);
}

/** Platformy, ktoré si užívateľ vybral pre región (cookie "plats_SK", napr. "8.337"). */
export async function selectedPlats(region: string): Promise<number[]> {
  const v = (await cookies()).get(`plats_${region}`)?.value ?? "";
  const ids = v.split(".").map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 30);
  if (!ids.length) return ids;
  // Staršie výbery môžu obsahovať varianty („Netflix Standard with Ads“) – tie dnes patria pod hlavnú platformu.
  const alias = await providerAliases().catch(() => new Map());
  return [...new Set(ids.map((i) => alias.get(i)?.id ?? i))];
}
