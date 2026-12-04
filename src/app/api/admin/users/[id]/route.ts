import { NextResponse } from "next/server";
import { hashPassword, revokeUserSessions } from "@/lib/auth";
import { db } from "@/lib/db";
import { bool, guard, Invalid, readBody, str } from "../../_util";
import { audit, password, roleAndBranch } from "../_user";

/**
 * Owner only. Body (any of): { name }, { role, branchId }, { isActive }, { password }, { revokeSessions: true }.
 * Deactivating, changing the role or resetting the password also signs the user out everywhere.
 */
export const PATCH = guard(async (req: Request, ctx: RouteContext<"/api/admin/users/[id]">) => {
  const { id } = await ctx.params;
  const b = await readBody(req);
  const target = await db.user.findUniqueOrThrow({ where: { id } });

  const data: { name?: string; role?: string; branchId?: string | null; isActive?: boolean; passwordHash?: string } = {};
  if (b.name !== undefined) data.name = str(b, "name", "Name", { max: 60 });
  if (b.role !== undefined) Object.assign(data, await roleAndBranch(b));
  if (b.isActive !== undefined) data.isActive = bool(b, "isActive");
  if (b.password !== undefined) data.passwordHash = await hashPassword(password(b));

  // never lock the shop out: keep at least one active owner
  const losesOwner = target.role === "OWNER" && ((data.role && data.role !== "OWNER") || data.isActive === false);
  if (losesOwner && (await db.user.count({ where: { role: "OWNER", isActive: true } })) <= 1) throw new Invalid("Keep at least one active owner");

  await db.user.update({ where: { id }, data });
  const signOut = b.revokeSessions === true || data.isActive === false || !!data.role || !!data.passwordHash;
  if (signOut) await revokeUserSessions(id);
  const what = [
    data.name && "name",
    data.role && `role ${data.role}`,
    data.isActive !== undefined && (data.isActive ? "activated" : "deactivated"),
    data.passwordHash && "password reset",
    signOut && "signed out of all devices",
  ].filter(Boolean);
  await audit("user_update", `${target.username}: ${what.join(", ")}`);
  return NextResponse.json({ ok: true });
});
