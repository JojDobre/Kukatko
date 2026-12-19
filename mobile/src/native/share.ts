import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";

/** WebView v Androide nemá navigator.share: nahradíme ho natívnym zdieľaním. */
export function initShare() {
  if (!Capacitor.isNativePlatform()) return;
  const nav = navigator as Navigator & { share?: unknown; canShare?: unknown };
  nav.share = async (d: ShareData) => {
    try {
      await Share.share({ title: d.title, text: d.text, url: d.url, dialogTitle: d.title });
    } catch (e) {
      throw Object.assign(new Error("AbortError"), { name: "AbortError", cause: e });
    }
  };
  // Súbory (obrázok ročného prehľadu) cez tento most neposielame: komponent použije odkaz.
  nav.canShare = (d?: ShareData) => !d?.files?.length;
}
