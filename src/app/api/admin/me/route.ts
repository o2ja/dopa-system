import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { hashPassword, revokeOtherSessions, SESSION_COOKIE, verifyPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { guard, Invalid, readBody, str } from "../_util";
import { actor, audit, password } from "../users/_user";

/** Change my own password: { currentPassword, password }. Keeps this device signed in, signs out every other one. */
export const PATCH = guard(async (req: Request) => {
  const me = await actor();
  const b = await readBody(req);
  const current = str(b, "currentPassword", "Current password", { max: 200 })!;
  const next = password(b);
  const { passwordHash } = await db.user.findUniqueOrThrow({ where: { id: me.id }, select: { passwordHash: true } });
  if (!(await verifyPassword(current, passwordHash))) throw new Invalid("Current password is wrong", 403);
  if (current === next) throw new Invalid("Choose a new password");
  await db.user.update({ where: { id: me.id }, data: { passwordHash: await hashPassword(next) } });
  await revokeOtherSessions(me.id, (await cookies()).get(SESSION_COOKIE)!.value);
  await audit("user_update", `${me.username}: changed own password, other devices signed out`);
  return NextResponse.json({ ok: true });
});
