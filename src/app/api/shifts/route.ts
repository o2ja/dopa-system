import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { OrderError } from "@/lib/orders";
import { assertBranchAccess, bad, handle, openShift, readJson, requireBranch } from "../pos/_lib";

/** Current open shift for a branch, or `{ shift: null }`. */
export function GET(req: Request) {
  return handle(async () => {
    const branch = await requireBranch(new URL(req.url).searchParams.get("branchId"));
    return NextResponse.json({ shift: await openShift(branch.id) });
  });
}

export function POST(req: Request) {
  return handle(async () => {
    const b = await readJson(req);
    const branch = await requireBranch(b.branchId);
    const cashierName = typeof b.cashierName === "string" ? b.cashierName.trim().slice(0, 60) : "";
    if (!cashierName) return bad("Cashier name is required");
    const openingFloat = Number(b.openingFloat);
    if (!Number.isInteger(openingFloat) || openingFloat < 0 || openingFloat > 100_000_000) return bad("Invalid opening float");
    if (await db.shift.findFirst({ where: { branchId: branch.id, status: "open" } })) throw new OrderError("A shift is already open", 409);

    const user = await assertBranchAccess(branch.id);
    await db.shift.create({ data: { branchId: branch.id, cashierName, openingFloat, cashierId: user.id, cashierSince: new Date() } });
    await db.auditLog.create({ data: { action: "shift_open", actor: user.username, branchId: branch.id, detail: `${cashierName}, float ${openingFloat} fils` } });
    return NextResponse.json({ shift: await openShift(branch.id) }, { status: 201 });
  });
}
