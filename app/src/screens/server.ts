import "server-only";
import { redirect } from "next/navigation";
import { loadHome } from "./home.load";
import { loadCatalog } from "./catalog.load";
import { loadSearch } from "./search.load";
import { loadWatchlist } from "./watchlist.load";
import { loadProfile } from "./profile.load";
import { loadCharts } from "./charts.load";
import { loadChart } from "./chart.load";
import { loadCalendar } from "./calendar.load";
import { loadPick } from "./pick.load";
import { loadPlatforms } from "./platforms.load";
import { loadPlatform } from "./platform.load";
import { loadPerson } from "./person.load";
import { loadStats } from "./stats.load";
import { loadStatsDetail } from "./statsDetail.load";
import { loadTogether } from "./together.load";
import { loadTvProgram } from "./tvProgram.load";
import { loadAbout } from "./about.load";
import { loadTitleScreen } from "./title.load";
import { loadSimilar } from "./similar.load";
import { loadEpisodeScreen } from "./episode.load";
import { loadSagas } from "./sagas.load";
import { loadSaga } from "./saga.load";
import { loadPlaylists } from "./playlists.load";
import { loadPlaylist } from "./playlist.load";
import { loadAlbum } from "./album.load";
import type { RouteParams, ScreenBase, SearchParams } from "./types";

type Loader = (pc: ScreenBase, params: RouteParams, sp: SearchParams) => Promise<unknown>;

/** Odkaz z QR kódu: /transfer?code=XXXX → profil s predvyplneným kódom. */
const transfer: Loader = async ({ h }, _p, sp) => {
  const code = (sp.code ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 8);
  redirect(h(`/profile${code ? `?code=${code}` : ""}#transfer`));
};

/**
 * Trasy natívnej appky: cesta bez jazykovej predpony → názov obrazovky a jej loader.
 * Rovnaké adresy ako na webe, takže odkazy fungujú v oboch.
 */
const ROUTES: { re: RegExp; screen: string; load: Loader }[] = [
  { re: /^\/$/, screen: "home", load: loadHome as Loader },
  { re: /^\/catalog$/, screen: "catalog", load: loadCatalog as Loader },
  { re: /^\/search$/, screen: "search", load: loadSearch as Loader },
  { re: /^\/watchlist$/, screen: "watchlist", load: loadWatchlist as Loader },
  { re: /^\/profile$/, screen: "profile", load: loadProfile as Loader },
  { re: /^\/charts$/, screen: "charts", load: loadCharts as Loader },
  { re: /^\/charts\/(?<key>[^/]+)$/, screen: "chart", load: loadChart as Loader },
  { re: /^\/calendar$/, screen: "calendar", load: loadCalendar as Loader },
  { re: /^\/pick$/, screen: "pick", load: loadPick as Loader },
  { re: /^\/platforms$/, screen: "platforms", load: loadPlatforms as Loader },
  { re: /^\/platform\/(?<slug>[^/]+)$/, screen: "platform", load: loadPlatform as Loader },
  { re: /^\/person\/(?<slug>[^/]+)$/, screen: "person", load: loadPerson as Loader },
  { re: /^\/stats$/, screen: "stats", load: loadStats as Loader },
  { re: /^\/stats\/detail$/, screen: "statsDetail", load: loadStatsDetail as Loader },
  { re: /^\/together$/, screen: "together", load: loadTogether as Loader },
  { re: /^\/tv-program$/, screen: "tvProgram", load: loadTvProgram as Loader },
  { re: /^\/about$/, screen: "about", load: loadAbout as Loader },
  { re: /^\/(?<kind>tv|movie)\/(?<slug>[^/]+)$/, screen: "title", load: loadTitleScreen as Loader },
  { re: /^\/(?<kind>tv|movie)\/(?<slug>[^/]+)\/similar$/, screen: "similar", load: loadSimilar as Loader },
  { re: /^\/tv\/(?<slug>[^/]+)\/season\/(?<season>\d+)\/episode\/(?<episode>\d+)$/, screen: "episode", load: loadEpisodeScreen as Loader },
  { re: /^\/sagas$/, screen: "sagas", load: loadSagas as Loader },
  { re: /^\/saga\/(?<slug>[^/]+)$/, screen: "saga", load: loadSaga as Loader },
  { re: /^\/playlists$/, screen: "playlists", load: loadPlaylists as Loader },
  { re: /^\/playlist\/(?<id>\d+)$/, screen: "playlist", load: loadPlaylist as Loader },
  { re: /^\/album$/, screen: "album", load: loadAlbum as Loader },
  { re: /^\/transfer$/, screen: "transfer", load: transfer },
];

export function matchScreen(bare: string) {
  for (const r of ROUTES) {
    const m = r.re.exec(bare);
    if (m) return { screen: r.screen, load: r.load, params: (m.groups ?? {}) as RouteParams };
  }
  return null;
}
