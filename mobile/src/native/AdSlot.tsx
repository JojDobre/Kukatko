import type { Lang } from "@/lib/locales";

/**
 * Reklamné miesto v natívnej appke. AdSense v appke Google nedovoľuje, sem príde AdMob
 * (natívna reklama sa vykreslí nad webview na pozícii tohto miesta).
 */
export type AdVariant = "feed" | "rect" | "page";
export default function AdSlot(_: { variant: AdVariant; lang: Lang; hidden?: boolean }) {
  return null;
}
