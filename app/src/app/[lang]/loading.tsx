/**
 * Kostra stránky, kým server pripraví obsah. Next.js ju ukáže hneď po ťuknutí na odkaz
 * (a vopred si ju stiahne pri prefetchi), takže prechod pôsobí okamžite.
 */
export default function Loading() {
  return (
    <div className="bento skel" aria-busy="true" aria-label="…">
      <div className="tile w4 sk-hero" />
      <div className="tile w4 sk-row"><i /><i /><i /><i /></div>
      <div className="tile w4 sk-posters">{Array.from({ length: 6 }, (_, i) => <i key={i} />)}</div>
      <div className="tile w2 sk-list"><i /><i /><i /></div>
      <div className="tile w2 sk-list"><i /><i /><i /></div>
    </div>
  );
}
