import { forwardRef, type AnchorHTMLAttributes } from "react";
import { Link as RLink } from "react-router";
import { prefetchPage } from "../data";

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string | { pathname?: string; query?: Record<string, string> };
  prefetch?: boolean | null;
  scroll?: boolean;
  replace?: boolean;
};

/** next/link v appke: navigácia cez react-router, dáta stránky sa začnú sťahovať už pri dotyku (prop prefetch sa ignoruje). */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const Link = forwardRef<HTMLAnchorElement, Props>(function Link({ href, prefetch: _p, scroll, replace, onPointerDown, ...rest }, ref) {
  const to = typeof href === "string" ? href : `${href.pathname ?? ""}${href.query ? `?${new URLSearchParams(href.query)}` : ""}`;
  return (
    <RLink ref={ref} to={to} replace={replace} state={scroll === false ? { keepScroll: true } : undefined} viewTransition={false}
      onPointerDown={(e) => { onPointerDown?.(e); prefetchPage(to); }} {...rest} />
  );
});
export default Link;
