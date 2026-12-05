import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { OrderError } from "@/lib/orders";
import { assertBranchAccess, bad, handle, readJson } from "../../../pos/_lib";
import { liveTotals, shiftReport } from "../../_report";

export function POST(req: Request, ctx: RouteContext<"/api/shifts/[id]/close">) {
  return handle(async () => {
    const { id } = await ctx.params;
    const b = await readJson(req);
    const actualCash = Number(b.actualCash);
    if (!Number.isInteger(actualCash) || actualCash < 0 || actualCash > 1_000_000_000) return bad("Invalid counted cash amount");
    const notes = typeof b.notes === "string" ? b.notes.trim().slice(0, 300) || null : null;

    const shift = await db.shift.findUnique({ where: { id } });
    if (!shift) throw new OrderError("Shift not found", 404);
    const user = await assertBranchAccess(shift.branchId);

    await db.$transaction(async (tx) => {
      // Flip the status first: it row-locks the shift, so a second close (double tap, admin + till) gets 409 instead of overwriting the Z-report.
      const { count } = await tx.shift.updateMany({ where: { id, status: "open" }, data: { status: "closed", closedAt: new Date(), closedBy: user.name } });
      if (!count) throw new OrderError("Shift is already closed", 409);
      const t = await liveTotals(id, tx);
      const expectedCash = shift.openingFloat + t.cash;
      await tx.shift.update({
        where: { id },
        data: {
          cashSales: t.cash,
          cliqSales: t.cliq,
          cardSales: t.card,
          discountTotal: t.discount,
          orderCount: t.orderCount,
          expectedCash,
          actualCash,
          variance: actualCash - expectedCash,
          notes,
        },
      });
      await tx.auditLog.create({ data: { action: "shift_close", actor: user.username, branchId: shift.branchId, detail: `counted ${actualCash} fils, expected ${expectedCash}` } });
    });
    return NextResponse.json(await shiftReport(id));
  });
}
