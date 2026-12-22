import type { ComponentType } from "react";
import type { ScreenProps } from "@/screens/types";
import HomeView from "@/screens/home";
import CatalogView from "@/screens/catalog";
import SearchView from "@/screens/search";
import WatchlistView from "@/screens/watchlist";
import ProfileView from "@/screens/profile";
import ChartsView from "@/screens/charts";
import ChartView from "@/screens/chart";
import CalendarView from "@/screens/calendar";
import PickView from "@/screens/pick";
import PlatformsView from "@/screens/platforms";
import PlatformView from "@/screens/platform";
import PersonView from "@/screens/person";
import StatsView from "@/screens/stats";
import StatsDetailView from "@/screens/statsDetail";
import TogetherView from "@/screens/together";
import TvProgramView from "@/screens/tvProgram";
import AboutView from "@/screens/about";
import TitleView from "@/screens/title";
import SimilarView from "@/screens/similar";
import EpisodeView from "@/screens/episode";
import SagasView from "@/screens/sagas";
import SagaView from "@/screens/saga";
import PlaylistsView from "@/screens/playlists";
import PlaylistView from "@/screens/playlist";
import AlbumView from "@/screens/album";

/** Obrazovky appky podľa názvu, ktorý vráti server (/api/app/page). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const VIEWS: Record<string, ComponentType<ScreenProps<any>>> = {
  home: HomeView,
  catalog: CatalogView,
  search: SearchView,
  watchlist: WatchlistView,
  profile: ProfileView,
  charts: ChartsView,
  chart: ChartView,
  calendar: CalendarView,
  pick: PickView,
  platforms: PlatformsView,
  platform: PlatformView,
  person: PersonView,
  stats: StatsView,
  statsDetail: StatsDetailView,
  together: TogetherView,
  tvProgram: TvProgramView,
  about: AboutView,
  title: TitleView,
  similar: SimilarView,
  episode: EpisodeView,
  sagas: SagasView,
  saga: SagaView,
  playlists: PlaylistsView,
  playlist: PlaylistView,
  album: AlbumView,
};
