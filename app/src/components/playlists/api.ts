/** Volanie /api/playlists. Vráti odpoveď, pri chybe { error }. */
export async function pl<T = { ok: boolean }>(action: string, body: object = {}): Promise<Partial<T> & { error?: string }> {
  const r = await fetch("/api/playlists", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...body }) }).catch(() => null);
  const j = await r?.json().catch(() => null);
  return r?.ok && j ? j : { error: j?.error ?? "error" } as Partial<T> & { error: string };
}
