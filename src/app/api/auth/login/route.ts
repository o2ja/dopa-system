import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { cookieOptions, createSession, hashPassword, revokeSession, SESSION_COOKIE, verifyPassword } from "@/lib/auth";

// Compared against when the username doesn't exist, so timing doesn't reveal valid usernames.
const DUMMY = hashPassword("dopa-dummy-password");

export async function POST(req: Request) {
  const b: Record<string, unknown> | null = await req.json().catch(() => null);
  const username = typeof b?.username === "string" ? b.username.trim().toLowerCase().slice(0, 60) : "";
  const password = typeof b?.password === "string" ? b.password.slice(0, 200) : "";
  const remember = b?.remember === true;

  const user = username ? await db.user.findUnique({ where: { username } }) : null;
  const ok = await verifyPassword(password, user?.passwordHash ?? (await DUMMY));
  if (!user || !ok || !user.isActive) {
    await new Promise((r) => setTimeout(r, 400));
    return NextResponse.json({ error: "Incorrect username or password" }, { status: 401 });
  }

  const previous = (await cookies()).get(SESSION_COOKIE)?.value; // switching user on this device ends the old session
  if (previous) await revokeSession(previous);
  const token = await createSession(user.id, remember, req.headers.get("user-agent") ?? "");
  await db.auditLog.create({ data: { action: "login", actor: user.username, branchId: user.branchId, detail: remember ? "remembered device" : "" } });
  const res = NextResponse.json({ ok: true, role: user.role, home: user.role === "CASHIER" ? "/pos" : "/admin" });
  res.cookies.set(SESSION_COOKIE, token, cookieOptions(req, remember));
  return res;
}
