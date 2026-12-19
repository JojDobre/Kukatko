import { Capacitor } from "@capacitor/core";
import { AdMob, BannerAdPluginEvents, BannerAdPosition, BannerAdSize } from "@capacitor-community/admob";

/**
 * Reklama v natívnej appke: AdMob banner na spodku obrazovky (spodné menu sa posunie nad neho,
 * rovnako ako pri kotvovej reklame na webe). Prémium reklamy nemá.
 * ID reklamnej jednotky príde pri zostavení (VITE_ADMOB_BANNER); bez neho testovacia reklama Google.
 */
const TEST_BANNER = "ca-app-pub-3940256099942544/9214589741";
const BANNER = (import.meta.env.VITE_ADMOB_BANNER as string | undefined) || TEST_BANNER;
let started = false;
let shown = false;

const setH = (h: number) => document.documentElement.style.setProperty("--anchor-h", `${Math.max(0, Math.round(h))}px`);

/** Zavolá sa, keď vieme, či je užívateľ prémiový (z /api/app/shell). */
export async function syncAds(premium: boolean) {
  if (!Capacitor.isNativePlatform()) return;
  if (premium) {
    if (shown) { shown = false; await AdMob.removeBanner().catch(() => {}); setH(0); }
    return;
  }
  if (shown) return;
  shown = true;
  try {
    if (!started) {
      started = true;
      await AdMob.initialize();
      await AdMob.addListener(BannerAdPluginEvents.SizeChanged, (s) => setH(s.height));
      await AdMob.addListener(BannerAdPluginEvents.FailedToLoad, () => setH(0));
      // Súhlas v EÚ (GDPR): formulár Google UMP, ak ho treba.
      const info = await AdMob.requestConsentInfo();
      if (!info.canRequestAds && info.isConsentFormAvailable) await AdMob.showConsentForm();
    }
    await AdMob.showBanner({ adId: BANNER, adSize: BannerAdSize.ADAPTIVE_BANNER, position: BannerAdPosition.BOTTOM_CENTER, margin: 0, isTesting: BANNER === TEST_BANNER });
  } catch {
    shown = false;
    setH(0);
  }
}
