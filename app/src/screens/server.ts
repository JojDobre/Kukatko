import "server-only";
import { loadHome } from "./home.load";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

type Loader = (pc: ScreenBase, params: RouteParams, sp: SearchParams) => Promise<unknown>;

/**
 * Trasy natívnej appky: cesta bez jazykovej predpony → názov obrazovky a jej loader.
 * Rovnaké adresy ako na webe, takže odkazy fungujú v oboch.
 */
const ROUTES: { re: RegExp; screen: string; load: Loader }[] = [
  { re: /^\/$/, screen: "home", load: (pc) => loadHome(pc) },
];

export function matchScreen(bare: string) {
  for (const r of ROUTES) {
    const m = r.re.exec(bare);
    if (m) return { screen: r.screen, load: r.load, params: (m.groups ?? {}) as RouteParams };
  }
  return null;
}
