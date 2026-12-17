/**
 * JSON pre dáta obrazoviek medzi serverom a appkou. Zachová dátumy, Set a Map,
 * aby view dostal v appke presne to isté, čo na webe.
 */
export function toWire(value: unknown): string {
  return JSON.stringify(value, function (this: Record<string, unknown>, k, v) {
    const raw = this[k];
    if (raw instanceof Date) return { $d: raw.getTime() };
    if (raw instanceof Set) return { $s: [...raw] };
    if (raw instanceof Map) return { $m: [...raw] };
    return v;
  });
}

export function fromWire<T = unknown>(text: string): T {
  return JSON.parse(text, (_k, v) => {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const keys = Object.keys(v);
      if (keys.length === 1) {
        if (keys[0] === "$d") return new Date(v.$d);
        if (keys[0] === "$s") return new Set(v.$s);
        if (keys[0] === "$m") return new Map(v.$m);
      }
    }
    return v;
  });
}
