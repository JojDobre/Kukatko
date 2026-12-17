import { useMemo } from "react";
import { useLocation, useNavigate, useSearchParams as useRSearchParams } from "react-router";
import { prefetchPage, refreshAll } from "../data";

/** next/navigation v appke (react-router + vlastná dátová vrstva). */
export function usePathname() {
  return useLocation().pathname;
}

export function useSearchParams() {
  return useRSearchParams()[0];
}

export function useRouter() {
  const nav = useNavigate();
  return useMemo(() => ({
    push: (h: string, o?: { scroll?: boolean }) => { void nav(h, { state: o?.scroll === false ? { keepScroll: true } : undefined }); },
    replace: (h: string, o?: { scroll?: boolean }) => { void nav(h, { replace: true, state: o?.scroll === false ? { keepScroll: true } : undefined }); },
    back: () => { void nav(-1); },
    forward: () => { void nav(1); },
    refresh: () => refreshAll(),
    prefetch: (h: string, _o?: { kind?: unknown }) => prefetchPage(h),
  }), [nav]);
}

export class NotFound extends Error { constructor() { super("NOT_FOUND"); } }
export function notFound(): never { throw new NotFound(); }
export function redirect(url: string): never { location.assign(url); throw new Error("REDIRECT"); }
export const permanentRedirect = redirect;
