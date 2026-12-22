import { notFound, permanentRedirect } from "next/navigation";
import { deviceId } from "@/lib/device";
import { deviceProfile } from "@/lib/features";
import { todayISO } from "@/lib/format";
import { byRelease, getSaga, isDone, partKey, sagaCards, sagaPath, seenProgress } from "@/lib/sagas";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

export async function loadSaga({ lang, ctx, h }: ScreenBase, params: RouteParams, sp: SearchParams) {
  const s = await getSaga(decodeURIComponent(params.slug), lang);
  if (!s) notFound();
  const path = sagaPath(s);
  if (path !== `/saga/${params.slug}`) permanentRedirect(h(path));
  const dev = await deviceId();
  const story = s.world && sp.order === "story";
  const [cards, prog, me] = await Promise.all([sagaCards(ctx, s.parts), seenProgress(dev), dev ? deviceProfile(dev) : null]);
  const today = todayISO();
  const parts = (story ? s.parts : byRelease(s.parts)).map((p) => {
    const k = partKey(p), card = cards[k] ?? null, pr = prog[k] ?? null;
    return { ...p, key: k, card, prog: pr, done: isDone(pr ?? undefined), future: p.date ? p.date > today : (p.year ?? 9999) >= Number(today.slice(0, 4)) && !card };
  });
  // Pokračuje sa prvým nepozretým dielom, ktorý sa dá otvoriť (je v katalógu).
  const left = parts.filter((p) => !p.done && !p.future);
  const next = left.find((p) => p.card) ?? left[0] ?? null;
  return { id: s.id, world: s.world, name: s.name, path, story, parts, next: next?.key ?? null, done: parts.filter((p) => p.done).length, nick: me?.name?.split(" ")[0] ?? "" };
}
export type SagaData = Awaited<ReturnType<typeof loadSaga>>;
