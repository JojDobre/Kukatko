import { googleLoginEnabled, PLAY_PRODUCT, playEnabled, playManageUrl, playStoreUrl } from "@/lib/google";
import { deviceId, inApp } from "@/lib/device";
import { deviceInfo, providerList } from "@/lib/queries";
import { selectedPlats } from "@/lib/prefs";
import { GLOBAL, REGIONS, regionName } from "@/lib/locales";
import { currentAccount, deviceCounts } from "@/lib/account";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

const initials = (s: string) => s.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();

export async function loadProfile({ lang, d, ctx, h }: ScreenBase, params: RouteParams, sp: SearchParams) {
  
  const p = d.profile, a = d.account;
  const dev = await deviceId();
  const [info, account, counts, providers, selected, app] = await Promise.all([
    deviceInfo(dev), currentAccount(dev), deviceCounts(dev), providerList(ctx.region, 1), selectedPlats(ctx.region), inApp(),
  ]);
  const premiumOn = process.env.PREMIUM_ENABLED === "true";
  const active = !!info.premiumUntil && info.premiumUntil > new Date();
  const regions = REGIONS.map((code) => ({ code, name: regionName(code, lang) }))
    .sort((x, y) => Number(y.code === GLOBAL) - Number(x.code === GLOBAL) || x.name.localeCompare(y.name, lang));
  const mine = providers.filter((x) => selected.includes(x.id)).slice(0, 4);
  const notifyOn = info.prefs.episodes || info.prefs.seasons || info.prefs.availability;
  const g = { login: googleLoginEnabled(), play: playEnabled(), sku: PLAY_PRODUCT(), price: process.env.PREMIUM_PRICE_LABEL ?? "1,99 €", store: playStoreUrl(), manage: info.viaPlay ? playManageUrl() : null };
  return { sp, p, a, info, account, counts, providers, selected, app, premiumOn, active, regions, mine, notifyOn, g };
}
export type ProfileData = Awaited<ReturnType<typeof loadProfile>>;
