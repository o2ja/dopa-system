import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handle, openShift, requireBranch, toOrderDTO } from "../_lib";

// Polled every 3s: live orders, the rush counter, the Quick 86 list and the open shift (admin handovers show up on every tablet).
export function GET(req: Request) {
  return handle(async () => {
    const branch = await requireBranch(new URL(req.url).searchParams.get("branchId"));
    const [orders, rush, off, shift] = await Promise.all([
      db.order.findMany({
        where: {
          branchId: branch.id,
          status: { in: ["pending_verification", "received", "preparing", "ready"] },
          source: { not: "pos" }, // counter orders are already being made
        },
        include: { items: true },
        orderBy: { createdAt: "asc" },
      }),
      db.order.count({
        where: { branchId: branch.id, status: { notIn: ["rejected", "cancelled", "pending_payment"] }, createdAt: { gte: new Date(Date.now() - 15 * 60_000) } },
      }),
      db.branchItemAvailability.findMany({ where: { branchId: branch.id, isAvailable: false }, select: { itemId: true } }),
      openShift(branch.id),
    ]);
    return NextResponse.json({ orders: orders.map(toOrderDTO), rush, unavailable: off.map((o) => o.itemId), shift });
  });
}
