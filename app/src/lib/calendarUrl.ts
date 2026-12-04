export type CalState = { month: string; mine: boolean; kind: "tv" | "movie" | null; providers: number[]; genre: string | null; prem: boolean };

export function calQuery(s: CalState, defMonth: string) {
  const q = new URLSearchParams();
  if (s.month !== defMonth) q.set("month", s.month);
  if (s.mine) q.set("mine", "1");
  if (s.kind) q.set("k", s.kind);
  if (s.providers.length) q.set("p", s.providers.join("."));
  if (s.genre) q.set("g", s.genre);
  if (s.prem) q.set("pr", "1");
  return q.size ? `?${q}` : "";
}
