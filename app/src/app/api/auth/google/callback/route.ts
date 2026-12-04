import { NextResponse, type NextRequest } from "next/server";
import { authFinish } from "@/lib/google";
import { loginWithGoogle } from "@/lib/account";
import { DEVICE_COOKIE, ensureDevice, isUuid } from "@/lib/device";
import { deviceCookie } from "@/lib/merge";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

/** Návrat z Google: overí state, prihlási (zlúči údaje) a vráti užívateľa späť do profilu. */
export async function GET(req: NextRequest) {
  let next = "/profile";
  const back = (status: "ok" | "error") => {
    const u = new URL(next, SITE_URL);
    u.searchParams.set("login", status);
    return NextResponse.redirect(u);
  };
  try {
    const saved = JSON.parse(req.cookies.get("gauth")?.value ?? "null") as { state: string; verifier: string; next: string } | null;
    if (saved?.next) next = saved.next;
    const sp = req.nextUrl.searchParams;
    const code = sp.get("code");
    if (!saved || !code || sp.get("state") !== saved.state) return back("error");
    const user = await authFinish(code, saved.verifier);
    const dev = await ensureDevice();
    const bidOld = req.cookies.get("bid")?.value;
    const bid = isUuid(bidOld) ? bidOld : crypto.randomUUID();
    const target = await loginWithGoogle(user, dev, bid);
    const res = back("ok");
    const secure = SITE_URL.startsWith("https");
    res.cookies.set(DEVICE_COOKIE, target, deviceCookie(secure));
    res.cookies.set("bid", bid, deviceCookie(secure));
    res.cookies.delete({ name: "gauth", path: "/api/auth" });
    return res;
  } catch (e) {
    console.error("Prihlásenie cez Google zlyhalo", e);
    return back("error");
  }
}
