import { Capacitor } from "@capacitor/core";
import { AdMob } from "@capacitor-community/admob";

/**
 * AdMob v natívnej appke: len inicializácia a súhlas (GDPR, Google UMP). Samotné reklamy sú
 * dlaždice medzi sekciami (AdSlot + ui.ts), žiadny pás na spodku obrazovky. Prémium reklamy nemá.
 * ID reklamnej jednotky príde pri zostavení (VITE_ADMOB_BANNER); bez neho testovacia reklama Google.
 */
const TEST_UNIT = "ca-app-pub-3940256099942544/9214589741";
export const AD_UNIT = (import.meta.env.VITE_ADMOB_BANNER as string | undefined) || TEST_UNIT;
export const AD_TESTING = AD_UNIT === TEST_UNIT;

let ready: Promise<boolean> | null = null;

/** Pripraví AdMob (raz). Vráti, či sa smú zobrazovať reklamy. */
export function adsReady(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return Promise.resolve(false);
  ready ??= (async () => {
    try {
      await AdMob.initialize();
      const info = await AdMob.requestConsentInfo();
      if (!info.canRequestAds && info.isConsentFormAvailable) {
        const after = await AdMob.showConsentForm();
        return after.canRequestAds ?? true;
      }
      return info.canRequestAds ?? true;
    } catch {
      return false;
    }
  })();
  return ready;
}
