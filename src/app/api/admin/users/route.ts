import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { guard, readBody, str } from "../_util";
import { actor, assertCanManage, audit, password, roleAndBranch, username } from "./_user";

// Owners create any account; managers create cashiers only.
export const POST = guard(async (req: Request) => {
  const me = await actor();
  const b = await readBody(req);
  const name = str(b, "name", "Name", { max: 60 })!;
  const { role, branchId } = await roleAndBranch(b);
  assertCanManage(me, role);
  const user = await db.user.create({ data: { username: username(b), name, role, branchId, passwordHash: await hashPassword(password(b)) } });
  await audit("user_create", `${user.username} (${role}${branchId ? `, ${branchId}` : ""})`);
  return NextResponse.json({ id: user.id }, { status: 201 });
});
