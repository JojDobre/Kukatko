"use client";
import { useEffect } from "react";

/** Otvorí rozbaľovaciu sekciu (<details id="…">), na ktorú vedie odkaz s #kotvou. */
export default function OpenHash() {
  useEffect(() => {
    const open = () => {
      const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (el instanceof HTMLDetailsElement) { el.open = true; el.scrollIntoView({ block: "start" }); }
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return null;
}
