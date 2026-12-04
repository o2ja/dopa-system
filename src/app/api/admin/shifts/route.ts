import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { guard, int, Invalid, readBody, str } from "../_util";

/**
 * Owner or manager (cashiers never reach /api/admin): put a person on a branch's till.
 * Body: { branchId, userId, openingFloat? }. Open shift -> hand it over; none -> open one (openingFloat in fils required).
 * Orders keep their shiftId, so the Z-report covers the whole shift across handovers; the audit log records each one.
 */
export const POST = guard(async (req: Request) => {
  const b = await readBody(req);
  const me = (await currentUser())!;
  const branchId = str(b, "branchId", "Branch")!;
  const userId = str(b, "userId", "Staff member")!;
  const [branch, person] = await Promise.all([db.branch.findUnique({ where: { id: branchId } }), db.user.findUnique({ where: { id: userId } })]);
  if (!branch) throw new Invalid("Branch not found", 404);
  if (!person?.isActive) throw new Invalid("Choose an active staff member");
  if (person.role === "CASHIER" && person.branchId !== branchId) throw new Invalid(`${person.name} is a cashier at another branch`);

  const open = await db.shift.findFirst({ where: { branchId, status: "open" }, orderBy: { openedAt: "desc" } });
  const now = new Date();
  if (open) {
    if (open.cashierId === person.id) throw new Invalid(`${person.name} is already on the till`);
    await db.shift.update({ where: { id: open.id }, data: { cashierId: person.id, cashierName: person.name, cashierSince: now } });
    await db.auditLog.create({ data: { action: "shift_handover", actor: me.username, branchId, detail: `${open.cashierName} -> ${person.name}` } });
    return NextResponse.json({ ok: true, handedOver: true });
  }

  const openingFloat = int(b, "openingFloat", "Opening float", { max: 100_000_000 })!;
  await db.shift.create({ data: { branchId, cashierName: person.name, cashierId: person.id, cashierSince: now, openingFloat } });
  await db.auditLog.create({ data: { action: "shift_open", actor: me.username, branchId, detail: `${person.name}, float ${openingFloat} fils (from admin)` } });
  return NextResponse.json({ ok: true, opened: true }, { status: 201 });
});
