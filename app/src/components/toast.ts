"use client";
import type { NewCard } from "@/lib/album";

/** Krátka hláška dole na obrazovke. Volaj odkiaľkoľvek z klienta. */
export function toast(msg: string) {
  window.dispatchEvent(new CustomEvent("kuk:toast", { detail: msg }));
}

/** Po úspešnom POST /api/watched: ak pribudla karta do albumu, oslávime ju. */
export async function watchedDone(r: Response) {
  const j = await r.clone().json().catch(() => null) as { card?: NewCard | null } | null;
  if (j?.card) window.dispatchEvent(new CustomEvent("kuk:card", { detail: j.card }));
}
