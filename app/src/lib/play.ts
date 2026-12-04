import { sql } from "./db";
import { playAcknowledge, playSubscription } from "./google";

/** Overí nákup z Google Play a priradí prémium zariadeniu. Vráti dátum konca alebo null. */
export async function claimPlayPurchase(deviceId: string, token: string): Promise<Date | null> {
  const s = await playSubscription(token);
  if (!s?.active || !s.until) return null;
  if (!s.acknowledged && s.product) await playAcknowledge(s.product, token);
  await sql.begin(async (tx) => {
    // Pri zmene plánu Google vydá nový token; starý (linked) už neplatí. Token patrí vždy poslednému zariadeniu.
    if (s.linked) await tx`UPDATE devices SET play_token = NULL WHERE play_token = ${s.linked}`;
    await tx`UPDATE devices SET play_token = NULL WHERE play_token = ${token} AND id <> ${deviceId}`;
    await tx`UPDATE devices SET premium_until = GREATEST(premium_until, ${s.until}), play_token = ${token}, play_product = ${s.product}
      WHERE id = ${deviceId}`;
  });
  return s.until;
}

/** Denná kontrola: obnovené predplatné predĺži prémium, zrušené/vrátené ho ukončí. */
export async function refreshPlaySubscriptions() {
  const rows = await sql<{ id: string; play_token: string }[]>`SELECT id, play_token FROM devices
    WHERE play_token IS NOT NULL AND (premium_until IS NULL OR premium_until < now() + interval '2 days')`;
  let changed = 0;
  for (const r of rows) {
    try {
      const s = await playSubscription(r.play_token);
      if (!s) { await sql`UPDATE devices SET play_token = NULL, premium_until = LEAST(premium_until, now()) WHERE id = ${r.id}`; changed++; continue; }
      if (s.active && !s.acknowledged && s.product) await playAcknowledge(s.product, r.play_token);
      await sql`UPDATE devices SET premium_until = ${s.until} WHERE id = ${r.id}`;
      changed++;
    } catch (e) {
      console.error("Kontrola predplatného Google Play zlyhala", e);
    }
  }
  return { checked: rows.length, changed };
}
