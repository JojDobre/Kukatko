/** Prechod na obrazovku appky zvonka Reactu (upozornenie, návrat z prihlásenia). */
export function go(url: string) {
  const u = new URL(url, location.href);
  history.pushState(null, "", u.pathname + u.search + u.hash);
  dispatchEvent(new PopStateEvent("popstate"));
}
