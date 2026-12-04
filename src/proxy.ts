import { NextResponse, type NextRequest } from "next/server";
import { cookieOptions, denyRedirect, readSession, SESSION_COOKIE } from "@/lib/auth";

// Every staff page and API needs a live session (DB-backed, revocable). Role rules live in denyRedirect.
export async function proxy(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const s = await readSession(token);
  const { pathname, search } = req.nextUrl;
  const api = pathname.startsWith("/api/");

  if (!s) {
    if (api) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  const to = denyRedirect(s.user.role, pathname);
  if (to) return api ? NextResponse.json({ error: "Forbidden" }, { status: 403 }) : NextResponse.redirect(new URL(to, req.url));

  const res = NextResponse.next();
  if (s.renewed) res.cookies.set(SESSION_COOKIE, token!, cookieOptions(req, true)); // rolling "remember this device"
  return res;
}

export const config = {
  matcher: ["/pos/:path*", "/admin/:path*", "/api/pos/:path*", "/api/admin/:path*", "/api/shifts/:path*", "/api/upload"],
};
