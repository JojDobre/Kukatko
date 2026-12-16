"use client";
import { useEffect, useState } from "react";

/**
 * Obal novej stránky s animáciou podľa druhu prechodu (nastavuje NavFx):
 * karta v spodnom menu sa len rýchlo prelne, ďalšia stránka príde sprava, návrat späť zľava.
 * Pri prvom vykreslení na serveri je to obyčajné prelnutie.
 */
export default function PageFx({ children }: { children: React.ReactNode }) {
  const [kind] = useState(() => {
    if (typeof window === "undefined") return undefined;
    return window.__seenoNav;
  });
  // Po zobrazení druh zabudneme, aby prechod bez ťuknutia (napr. presmerovanie) bol len prelnutím.
  // (Až tu, nie pri vykreslení: React môže novú stránku vykresliť viackrát, kým ju zobrazí.)
  useEffect(() => { window.__seenoNav = undefined; }, []);
  return <div className={`page-in${kind ? ` pi-${kind}` : ""}`} suppressHydrationWarning>{children}</div>;
}
