import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { cookieOptions, revokeSession, SESSION_COOKIE } from "@/lib/auth";

export async function POST(req: Request) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) await revokeSession(token);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { ...cookieOptions(req, false), maxAge: 0 });
  return res;
}
