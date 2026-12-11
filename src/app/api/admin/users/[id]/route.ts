import { NextResponse } from "next/server";
import { hashPassword, revokeUserSessions, type Role } from "@/lib/auth";
import { db } from "@/lib/db";
import { bool, guard, Invalid, readBody, str } from "../../_util";
import { actor, assertCanManage, audit, password, roleAndBranch, username } from "../_user";

/**
 * Body (any of): { name }, { username }, { role, branchId }, { isActive }, { password }, { revokeSessions: true }.
 * The super admin edits anyone; owners edit owners and cashiers, never the super admin, and can't promote to it. Users are never deleted (orders keep their history).
 * Deactivating, changing the role or resetting the password also signs the user out everywhere.
 */
export const PATCH = guard(async (req: Request, ctx: RouteContext<"/api/admin/users/[id]">) => {
  const me = await actor();
  const { id } = await ctx.params;
  const b = await readBody(req);
  const target = await db.user.findUniqueOrThrow({ where: { id } });
  assertCanManage(me, target.role as Role);

  const data: { name?: string; username?: string; role?: string; branchId?: string | null; isActive?: boolean; passwordHash?: string } = {};
  if (b.name !== undefined) data.name = str(b, "name", "Name", { max: 60 });
  if (b.username !== undefined) data.username = username(b);
  if (b.role !== undefined) {
    Object.assign(data, await roleAndBranch(b));
    assertCanManage(me, data.role as Role);
  }
  if (b.isActive !== undefined) data.isActive = bool(b, "isActive");
  if (b.password !== undefined) data.passwordHash = await hashPassword(password(b));
  if (id === me.id && (data.isActive === false || (data.role && data.role !== me.role))) throw new Invalid("You can't deactivate or demote your own account");

  // never lock the system out: keep at least one active super admin
  const losesSuper = target.role === "SUPER_ADMIN" && ((data.role && data.role !== "SUPER_ADMIN") || data.isActive === false);
  if (losesSuper && (await db.user.count({ where: { role: "SUPER_ADMIN", isActive: true } })) <= 1) throw new Invalid("Keep at least one active super admin");

  if (data.username === target.username) delete data.username;
  if (data.username && (await db.user.count({ where: { username: data.username } }))) throw new Invalid("That username is taken", 409);

  await db.user.update({ where: { id }, data });
  const roleChanged = !!data.role && (data.role !== target.role || data.branchId !== target.branchId);
  const signOut = b.revokeSessions === true || data.isActive === false || roleChanged || !!data.passwordHash;
  if (signOut) await revokeUserSessions(id);
  const what = [
    data.name !== undefined && data.name !== target.name && "name",
    data.username && `username ${target.username} -> ${data.username}`,
    roleChanged && `role ${data.role}${data.branchId ? ` (${data.branchId})` : ""}`,
    data.isActive !== undefined && (data.isActive ? "activated" : "deactivated"),
    data.passwordHash && "password reset",
    signOut && "signed out of all devices",
  ].filter(Boolean);
  await audit("user_update", `${target.username}: ${what.join(", ") || "no change"}`);
  return NextResponse.json({ ok: true });
});
