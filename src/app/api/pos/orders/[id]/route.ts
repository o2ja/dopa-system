import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { OrderError } from "@/lib/orders";
import { dispatchPrintJobs, openCashDrawer } from "@/lib/print-dispatcher";
import { assertBranchAccess, bad, handle, readJson, toOrderDTO } from "../../_lib";

const FLOW = ["received", "preparing", "ready", "completed"];

/** Body: `{ status }` advances the order; `{ markPaid: "cash" | "card" | "cliq" }` collects an unpaid QR order. */
export function PATCH(req: Request, ctx: RouteContext<"/api/pos/orders/[id]">) {
  return handle(async () => {
    const { id } = await ctx.params;
    const b = await readJson(req);
    const order = await db.order.findUnique({ where: { id } });
    if (!order) throw new OrderError("Order not found", 404);
    const user = await assertBranchAccess(order.branchId);

    if (b.markPaid !== undefined) {
      if (b.markPaid !== "cash" && b.markPaid !== "card" && b.markPaid !== "cliq") return bad("Invalid payment method");
      if (order.paymentStatus !== "unpaid") throw new OrderError("Order is already paid", 409);
      // Money lands in the drawer of the shift that is open now, not the one the order was created in.
      const shift = await db.shift.findFirst({ where: { branchId: order.branchId, status: "open" } });
      const updated = await db.order.update({
        where: { id },
        data: { paymentMethod: b.markPaid, paymentStatus: "paid", shiftId: shift?.id ?? order.shiftId },
        include: { items: true },
      });
      if (b.markPaid === "cash") await openCashDrawer(order.branchId);
      return NextResponse.json(toOrderDTO(updated));
    }

    const next = String(b.status);
    const cur = FLOW.indexOf(order.status);
    if (cur < 0) throw new OrderError("This order's status can't be changed", 409);
    if (next === "cancelled") {
      if (order.status === "completed") throw new OrderError("Order is already completed", 409);
    } else {
      if (FLOW.indexOf(next) <= cur) return bad("Invalid status");
      if (next === "completed" && order.paymentStatus !== "paid") throw new OrderError("Collect payment first", 409);
    }
    const updated = await db.order.update({ where: { id }, data: { status: next }, include: { items: true } });
    if (next === "cancelled")
      await db.auditLog.create({ data: { action: "order_cancel", actor: user.username, branchId: order.branchId, orderId: id, detail: `#${order.number}, ${order.total} fils, ${order.paymentStatus}` } });
    // pickup orders are held back from the printers until staff accept them (no-op if already printed)
    if (order.source === "pickup" && next !== "cancelled") await dispatchPrintJobs(id);
    return NextResponse.json(toOrderDTO(updated));
  });
}
