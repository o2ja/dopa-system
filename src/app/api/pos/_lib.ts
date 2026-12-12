import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import type { PrintJob, Prisma } from "@prisma/client";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { OrderError } from "@/lib/orders";
import type { OrderItemModifier, ReceiptVerification } from "@/types";

export const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function handle(fn: () => Promise<Response>) {
  try {
    return await fn();
  } catch (e) {
    unstable_rethrow(e); // let Next's internal prerender/navigation signals through
    if (e instanceof OrderError) return bad(e.message, e.status);
    console.error(e);
    return bad("Something went wrong", 500);
  }
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  const body: unknown = await req.json().catch(() => null);
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
}

/** Signed-in user; cashiers may only touch their own branch. Single choke point for every POS/shift API. */
export async function assertBranchAccess(branchId: string) {
  const user = await currentUser();
  if (!user) throw new OrderError("Unauthorized", 401);
  if (user.role === "CASHIER" && user.branchId !== branchId) throw new OrderError("This account is locked to another branch", 403);
  return user;
}

export async function orderBranch(orderId: string) {
  const o = await db.order.findUnique({ where: { id: orderId }, select: { branchId: true } });
  if (!o) throw new OrderError("Order not found", 404);
  return assertBranchAccess(o.branchId);
}

export async function requireBranch(branchId: unknown) {
  if (typeof branchId !== "string" || !branchId) throw new OrderError("Branch is required");
  await assertBranchAccess(branchId);
  const branch = await db.branch.findUnique({ where: { id: branchId } });
  if (!branch) throw new OrderError("Branch not found", 404);
  return branch;
}

/** The branch's open shift as the POS sees it, or null. Shared by the POS page (server render), /api/shifts and the queue poll. */
export async function openShift(branchId: string) {
  const s = await db.shift.findFirst({ where: { branchId, status: "open" }, orderBy: { openedAt: "desc" } });
  return s && { id: s.id, cashierName: s.cashierName, openingFloat: s.openingFloat, openedAt: s.openedAt.toISOString(), cashierSince: (s.cashierSince ?? s.openedAt).toISOString() };
}

/** Full POS catalog + this branch's sold-out ids. */
export async function posMenu(branchId: string) {
  const [categories, off] = await Promise.all([
    db.category.findMany({
      orderBy: { sortOrder: "asc" },
      include: {
        items: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          include: {
            variants: { orderBy: { sortOrder: "asc" } },
            modifierGroups: { orderBy: { sortOrder: "asc" }, include: { modifiers: { where: { isAvailable: true }, orderBy: { id: "asc" } } } },
          },
        },
      },
    }),
    db.branchItemAvailability.findMany({ where: { branchId, isAvailable: false }, select: { itemId: true } }),
  ]);
  return {
    categories: categories.filter((c) => c.items.length).map((c) => ({ ...c, station: c.items[0].station })), // station drives the POS quick filters
    unavailable: off.map((o) => o.itemId),
  };
}

export const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

/** A print job as the till's own bridge takes it (POST localhost:9110/print). */
export const toLocalJob = (j: PrintJob) => ({ id: j.id, station: j.station, jobType: j.jobType, openCashDrawer: j.openCashDrawer, payload: JSON.parse(j.payload) as unknown });

type OrderRow = Prisma.OrderGetPayload<{ include: { items: true } }>;

/** Shape the POS client consumes: modifiers flattened to names, dates as ISO. */
export function toOrderDTO(o: OrderRow) {
  return {
    id: o.id,
    number: o.number,
    source: o.source,
    status: o.status,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    receiptUrl: o.receiptUrl,
    receiptVerification: o.receiptVerification ? (JSON.parse(o.receiptVerification) as ReceiptVerification) : null,
    tableNumber: o.tableNumber,
    customerName: o.customerName,
    customerPhone: o.customerPhone,
    pickupTime: o.pickupTime?.toISOString() ?? null,
    isInStore: o.isInStore,
    notes: o.notes,
    total: o.total,
    createdAt: o.createdAt.toISOString(),
    items: o.items.map((i) => ({
      id: i.id,
      name: i.name,
      variantName: i.variantName,
      modifiers: (JSON.parse(i.modifiers) as OrderItemModifier[]).map((m) => m.name),
      quantity: i.quantity,
      notes: i.notes,
    })),
  };
}
