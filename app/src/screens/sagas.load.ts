import { deviceId } from "@/lib/device";
import { doneCount, SAGA_PAGE, sagasStarted, sagaSearch, sagaWorlds, seenProgress } from "@/lib/sagas";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

export async function loadSagas({ lang }: ScreenBase, _p: RouteParams, sp: SearchParams) {
  const q = (sp.q ?? "").trim().slice(0, 60);
  const page = Math.min(500, Math.max(1, Math.floor(Number(sp.page)) || 1));
  const front = !q && page === 1;
  const [prog, worlds, list] = await Promise.all([deviceId().then(seenProgress), front ? sagaWorlds(lang) : [], sagaSearch(lang, { q, page })]);
  const started = front ? await sagasStarted(lang, prog) : [];
  const done = Object.fromEntries([...worlds, ...list.rows].map((s) => [s.id, doneCount(s.keys, prog)]).filter(([, n]) => n)) as Record<string, number>;
  return { q, page, pages: Math.max(1, Math.ceil(list.total / SAGA_PAGE)), worlds, started, rows: list.rows, total: list.total, done };
}
export type SagasData = Awaited<ReturnType<typeof loadSagas>>;
