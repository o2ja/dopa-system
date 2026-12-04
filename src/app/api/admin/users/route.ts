import { NextResponse } from "next/server";
import { hashPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { guard, Invalid, readBody, str } from "../_util";
import { audit, password, roleAndBranch, USERNAME } from "./_user";

// Owner only (proxy: OWNER_ONLY).
export const POST = guard(async (req: Request) => {
  const b = await readBody(req);
  const username = str(b, "username", "Username", { max: 40 })!.toLowerCase();
  if (!USERNAME.test(username)) throw new Invalid("Username: 3-40 characters, letters, digits, dot, dash or underscore");
  const name = str(b, "name", "Name", { max: 60 })!;
  const { role, branchId } = await roleAndBranch(b);
  const user = await db.user.create({ data: { username, name, role, branchId, passwordHash: await hashPassword(password(b)) } });
  await audit("user_create", `${username} (${role}${branchId ? `, ${branchId}` : ""})`);
  return NextResponse.json({ id: user.id }, { status: 201 });
});
