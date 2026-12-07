/**
 * Kostra stránky, kým server pripraví obsah (používa ju loading.tsx zoznamových stránok).
 * Next.js ju ukáže hneď po ťuknutí na odkaz a vopred si ju stiahne pri prefetchi.
 * Pozor: loading.tsx nedávaj nad stránky, ktoré volajú notFound() alebo presmerovanie
 * (detail titulu, herca, platformy, rebríčka). Pri streamovaní by vrátili 200 namiesto 404/308.
 */
export default function PageSkeleton() {
  return (
    <div className="bento skel" aria-busy="true">
      <div className="tile w4 sk-hero" />
      <div className="tile w4 sk-row"><i /><i /><i /><i /></div>
      <div className="tile w4 sk-posters">{Array.from({ length: 6 }, (_, i) => <i key={i} />)}</div>
      <div className="tile w2 sk-list"><i /><i /><i /></div>
      <div className="tile w2 sk-list"><i /><i /><i /></div>
    </div>
  );
}
