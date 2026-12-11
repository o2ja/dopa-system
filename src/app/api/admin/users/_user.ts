import { canManage, currentUser, visibleRoles, type Role } from "@/lib/auth";
import { db } from "@/lib/db";
import { Invalid, oneOf, str, type Body } from "../_util";

export const USERNAME = /^[a-z0-9._-]{3,40}$/;

export function username(b: Body) {
  const u = str(b, "username", "Username", { max: 40 })!.toLowerCase();
  if (!USERNAME.test(u)) throw new Invalid("Username: 3-40 characters, letters, digits, dot, dash or underscore");
  return u;
}

export function password(b: Body, key = "password") {
  const p = str(b, key, "Password", { max: 200 })!;
  if (p.length < 8) throw new Invalid("Password must be at least 8 characters");
  return p;
}

/** Signed-in actor, or 401. The proxy already keeps cashiers out of /api/admin; this is the second lock. */
export async function actor() {
  const me = await currentUser();
  if (!me) throw new Invalid("Unauthorized", 401);
  if (me.role === "CASHIER") throw new Invalid("Forbidden", 403);
  return me;
}

/** A target the actor may not manage answers like a missing user, so owners can't probe for the super admin. */
export function assertCanManage(me: { role: Role }, target: Role) {
  if (!canManage(me.role, target)) throw new Invalid("Not found", 404);
}

/** Role + branch pair: cashiers must have a branch, owners and the super admin see all branches. Owners can't even name SUPER_ADMIN. */
export async function roleAndBranch(b: Body, me: { role: Role }) {
  const role = oneOf<Role>(b, "role", "Role", visibleRoles(me.role))!;
  if (role !== "CASHIER") return { role, branchId: null };
  const branchId = typeof b.branchId === "string" ? b.branchId : "";
  if (!(await db.branch.findUnique({ where: { id: branchId } }))) throw new Invalid("Choose the cashier's branch");
  return { role, branchId };
}

export async function audit(action: string, detail: string) {
  const me = await currentUser();
  await db.auditLog.create({ data: { action, actor: me?.username ?? "unknown", detail } });
  return me;
}
