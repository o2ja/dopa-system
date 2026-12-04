import { currentUser, ROLES, type Role } from "@/lib/auth";
import { db } from "@/lib/db";
import { Invalid, oneOf, str, type Body } from "../_util";

export const USERNAME = /^[a-z0-9._-]{3,40}$/;

export function password(b: Body) {
  const p = str(b, "password", "Password", { max: 200 })!;
  if (p.length < 8) throw new Invalid("Password must be at least 8 characters");
  return p;
}

/** Role + branch pair: cashiers must have a branch, owners/managers see all branches. */
export async function roleAndBranch(b: Body) {
  const role = oneOf<Role>(b, "role", "Role", ROLES)!;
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
