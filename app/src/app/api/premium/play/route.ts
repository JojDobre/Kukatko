import { bad, handler } from "@/lib/api";
import { playEnabled } from "@/lib/google";
import { claimPlayPurchase } from "@/lib/play";

/** Android appka po nákupe (alebo pri obnove nákupov) pošle token z Google Play. */
export const POST = handler(async (dev, body) => {
  if (!playEnabled()) return bad("disabled");
  const tokens: string[] = (Array.isArray(body?.tokens) ? body.tokens : [body?.token]).filter((t: unknown) => typeof t === "string" && t.length > 10 && t.length < 600).slice(0, 5);
  if (!tokens.length) return bad("token");
  let until: Date | null = null;
  for (const t of tokens) {
    const u = await claimPlayPurchase(dev, t);
    if (u && (!until || u > until)) until = u;
  }
  return { ok: !!until, until };
}, { limit: [20, 60] });
