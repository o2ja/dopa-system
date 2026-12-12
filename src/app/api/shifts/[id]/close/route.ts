import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { OrderError } from "@/lib/orders";
import { printZReport } from "@/lib/print-dispatcher";
import { buildZReport, zTotals } from "@/lib/z-report";
import { assertBranchAccess, bad, handle, readJson, toLocalJob } from "../../../pos/_lib";
import { shiftOrders, shiftReport } from "../../_report";

export function POST(req: Request, ctx: RouteContext<"/api/shifts/[id]/close">) {
  return handle(async () => {
    const { id } = await ctx.params;
    const b = await readJson(req);
    const actualCash = Number(b.actualCash);
    if (!Number.isInteger(actualCash) || actualCash < 0 || actualCash > 1_000_000_000) return bad("Invalid counted cash amount");
    const notes = typeof b.notes === "string" ? b.notes.trim().slice(0, 300) || null : null;

    const shift = await db.shift.findUnique({ where: { id }, include: { branch: { select: { name: true } } } });
    if (!shift) throw new OrderError("Shift not found", 404);
    const user = await assertBranchAccess(shift.branchId);

    await db.$transaction(async (tx) => {
      // Flip the status first: it row-locks the shift, so a second close (double tap, admin + till) gets 409 instead of overwriting the Z-report.
      const closedAt = new Date();
      const { count } = await tx.shift.updateMany({ where: { id, status: "open" }, data: { status: "closed", closedAt, closedBy: user.name } });
      if (!count) throw new OrderError("Shift is already closed", 409);
      // one load of the orders feeds the stored totals and the printed report, so they can't disagree
      const t = zTotals(await shiftOrders(id, tx));
      const expectedCash = shift.openingFloat + t.payments.cash.total;
      await tx.shift.update({
        where: { id },
        data: {
          cashSales: t.payments.cash.total,
          cliqSales: t.payments.cliq.total,
          cardSales: t.payments.card.total,
          discountTotal: t.discount,
          orderCount: t.orderCount,
          expectedCash,
          actualCash,
          variance: actualCash - expectedCash,
          notes,
          zReport: JSON.stringify(buildZReport({ ...shift, closedAt, actualCash, notes }, shift.branch.name, t)),
        },
      });
      await tx.auditLog.create({ data: { action: "shift_close", actor: user.username, branchId: shift.branchId, detail: `counted ${actualCash} fils, expected ${expectedCash}` } });
    });
    const report = await shiftReport(id);
    // The shift is closed whatever happens here: a print problem only means the till falls back to the browser print.
    const job = await printZReport(shift.branchId, report.z, { local: b.localPrint === true }).catch((e) => (console.error(e), null));
    return NextResponse.json({ ...report, job: job && toLocalJob(job) });
  });
}
