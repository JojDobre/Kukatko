import { NextResponse, type NextRequest } from "next/server";
import { authStart, googleLoginEnabled } from "@/lib/google";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";
const safeNext = (n: string | null) => (n && n.startsWith("/") && !n.startsWith("//") ? n.slice(0, 200) : "/profile");

/** Začiatok prihlásenia: presmerovanie na Google. */
export function GET(req: NextRequest) {
  if (!googleLoginEnabled()) return NextResponse.json({ error: "disabled" }, { status: 404 });
  const { url, state, verifier } = authStart();
  const res = NextResponse.redirect(url);
  res.cookies.set("gauth", JSON.stringify({ state, verifier, next: safeNext(req.nextUrl.searchParams.get("next")), app: req.nextUrl.searchParams.get("app")?.slice(0, 64) ?? null }), {
    httpOnly: true, sameSite: "lax", path: "/api/auth", maxAge: 600, secure: SITE_URL.startsWith("https"),
  });
  return res;
}
