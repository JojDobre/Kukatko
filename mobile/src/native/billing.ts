import { Capacitor, registerPlugin } from "@capacitor/core";

/**
 * Google Play Billing v natívnej appke. Komponent PlayPremium z webu používa Digital Goods API
 * a PaymentRequest (tak to fungovalo v TWA); tu ich poskytneme nad natívnym pluginom
 * SeenoBilling (android/app/src/main/java/dobree/seeno/BillingPlugin.java).
 */
type Item = { itemId: string; price: { currency: string; value: string } };
type Owned = { itemId: string; purchaseToken: string };
interface BillingPlugin {
  getDetails(o: { ids: string[] }): Promise<{ items: Item[] }>;
  listPurchases(): Promise<{ items: Owned[] }>;
  purchase(o: { sku: string }): Promise<{ purchaseToken: string }>;
}
const Billing = registerPlugin<BillingPlugin>("SeenoBilling");
const PLAY = "https://play.google.com/billing";

export function initBilling() {
  if (!Capacitor.isNativePlatform()) return;
  const svc = {
    getDetails: async (ids: string[]) => (await Billing.getDetails({ ids })).items,
    listPurchases: async () => (await Billing.listPurchases()).items,
  };
  (window as unknown as { getDigitalGoodsService: (m: string) => Promise<unknown> }).getDigitalGoodsService =
    async (m: string) => (m === PLAY ? svc : null);

  class PlayPaymentRequest {
    private sku: string;
    constructor(methods: { supportedMethods: string; data?: { sku?: string } }[]) {
      this.sku = methods.find((x) => x.supportedMethods === PLAY)?.data?.sku ?? "";
    }
    async show() {
      try {
        const r = await Billing.purchase({ sku: this.sku });
        return { details: { purchaseToken: r.purchaseToken }, complete: async () => {} };
      } catch (e) {
        const msg = (e as Error)?.message ?? "";
        throw Object.assign(new Error(msg), { name: /cancel/i.test(msg) ? "AbortError" : "Error" });
      }
    }
  }
  (window as unknown as { PaymentRequest: unknown }).PaymentRequest = PlayPaymentRequest;
}
