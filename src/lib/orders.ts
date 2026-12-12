import { after } from "next/server";
import { db } from "@/lib/db";
import { verifyWebhook, webhookOrderId } from "@/lib/payments";
import { dispatchPrintJobs } from "@/lib/print-dispatcher";
import { verifyReceipt } from "@/lib/receipt-ocr";
import { ORDERING_PAUSED_TEXT, type CreateOrderInput, type OrderItemModifier, type OrderStatus, type PaymentStatus } from "@/types";

export class OrderError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

/**
 * Single source of truth for creating orders (customer site, QR and POS).
 * Recomputes every price server-side and enforces Quick 86.
 * - pos: paid on the spot, goes straight to "preparing" and prints (cash opens the drawer).
 * - website (qr table / pickup), gated per branch by onlineOrderingEnabled and the cash/cliq/card switches:
 *   - cash (pay in store): "received" + unpaid. In-store (table QR or the in-store toggle) prints right away; pickup prints once staff accept it.
 *   - cliq: needs the uploaded transfer receipt. "pending_verification", never printed until a cashier approves (verifyOrder).
 *   - card: online gateway. "pending_payment" (hidden from POS, no print) until the webhook calls settlePayment.
 */
export async function createOrder(input: CreateOrderInput) {
  const { branchId, source, paymentMethod } = input;
  if (!["pos", "qr", "pickup"].includes(source)) throw new OrderError("Invalid order source");
  if (!["cash", "cliq", "card"].includes(paymentMethod)) throw new OrderError("Invalid payment method");
  if (!Array.isArray(input.items) || input.items.length === 0) throw new OrderError("Your cart is empty");
  if (input.items.length > 50) throw new OrderError("Too many items in one order");
  const web = source !== "pos";

  const branch = await db.branch.findUnique({ where: { id: branchId } });
  if (!branch) throw new OrderError("Branch not found", 404);
  if (web && !branch.isActive) throw new OrderError("This branch is not taking online orders yet", 404);
  if (web && !branch.isOpen) throw new OrderError("This branch is closed right now");
  if (web && !branch.onlineOrderingEnabled) throw new OrderError(branch.orderingPausedMessage || ORDERING_PAUSED_TEXT, 403);
  if (web && !{ cash: branch.cashEnabled, cliq: branch.cliqEnabled, card: branch.cardEnabled }[paymentMethod])
    throw new OrderError("That payment method isn't available right now");
  const cliqCheck = web && paymentMethod === "cliq";
  if (cliqCheck && !input.receiptUrl) throw new OrderError("Please upload your CliQ receipt");

  const table = input.tableNumber ?? null;
  if (source === "qr" && (!Number.isInteger(table) || table! < 1 || table! > branch.tableCount))
    throw new OrderError("Invalid table number");
  const inStore = source === "qr" || (source === "pickup" && input.isInStore === true);
  if (inStore && table !== null && (!Number.isInteger(table) || table < 1 || table > branch.tableCount)) throw new OrderError("Invalid table number");

  const itemIds = [...new Set(input.items.map((l) => l.menuItemId))];
  const menuItems = await db.menuItem.findMany({
    where: { id: { in: itemIds } },
    include: {
      variants: true,
      modifierGroups: { include: { modifiers: { where: { isAvailable: true } } } },
      availability: { where: { branchId } },
    },
  });
  const byId = new Map(menuItems.map((m) => [m.id, m]));

  const lines = input.items.map((line) => {
    const item = byId.get(line.menuItemId);
    if (!item || !item.isActive) throw new OrderError("Item not available");
    if (item.availability[0]?.isAvailable === false) throw new OrderError(`Sold out: ${item.name}`);
    const qty = line.quantity;
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) throw new OrderError("Invalid quantity");

    let unit = item.basePrice;
    let variant: (typeof item.variants)[number] | undefined;
    if (item.variants.length) {
      variant = line.variantId
        ? item.variants.find((v) => v.id === line.variantId)
        : item.variants.find((v) => v.isDefault) ?? item.variants[0];
      if (!variant) throw new OrderError(`Invalid option for ${item.name}`);
      unit = variant.price;
    }

    const mods: OrderItemModifier[] = [];
    const picked = new Set(line.modifierIds ?? []);
    for (const group of item.modifierGroups) {
      const chosen = group.modifiers.filter((m) => picked.has(m.id));
      if (chosen.length < group.minSelect || chosen.length > group.maxSelect)
        throw new OrderError(`Invalid selection for ${group.name}`);
      chosen.forEach((m) => {
        picked.delete(m.id);
        mods.push({ id: m.id, name: m.name, price: m.price });
        unit += m.price;
      });
    }
    if (picked.size) throw new OrderError("Invalid add-on");

    return {
      menuItemId: item.id,
      name: item.name,
      variantId: variant?.id ?? null,
      variantName: variant?.name ?? null,
      modifiers: JSON.stringify(mods),
      station: item.station,
      quantity: qty,
      unitPrice: unit,
      lineTotal: unit * qty,
      notes: line.notes?.slice(0, 200) || null,
    };
  });

  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const status: OrderStatus = !web ? "preparing" : cliqCheck ? "pending_verification" : paymentMethod === "card" ? "pending_payment" : "received";
  const paymentStatus: PaymentStatus = !web ? "paid" : cliqCheck ? "pending_verification" : "unpaid";

  let shiftId = input.shiftId ?? null;
  if (!shiftId) {
    const open = await db.shift.findFirst({ where: { branchId, status: "open" }, orderBy: { openedAt: "desc" } });
    shiftId = open?.id ?? null;
  }
  if (source === "pos" && !shiftId) throw new OrderError("Open a shift first");

  // Daily number = today's count + 1. The per-branch lock (held until commit) stops two tills getting the same one.
  const order = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${branchId}))`;
    const number = (await tx.order.count({ where: { branchId, createdAt: { gte: startOfToday() } } })) + 1;
    return tx.order.create({
      data: {
        number,
        branchId,
        shiftId,
        source,
        status,
        paymentMethod,
        paymentStatus,
        receiptUrl: cliqCheck ? input.receiptUrl : null,
        tableNumber: table,
        customerName: input.customerName?.slice(0, 80) || null,
        customerPhone: input.customerPhone?.slice(0, 20) || null,
        pickupTime: source === "pickup" && inStore ? new Date() : input.pickupTime ? new Date(input.pickupTime) : null,
        isInStore: inStore,
        notes: input.notes?.slice(0, 300) || null,
        subtotal,
        total: subtotal,
        items: { create: lines },
      },
      include: { items: true },
    });
  });

  const printJobs = source === "pickup" && !inStore ? [] : await dispatchPrintJobs(order.id, { local: input.localPrint });
  if (order.receiptUrl) after(() => verifyReceipt(order.id)); // OCR + duplicate-hash pre-check, after the response
  return { ...order, printJobs };
}

/** Cashier approves/rejects a CliQ order. Approval marks it paid and sends it to the printers. */
export async function verifyOrder(orderId: string, approve: boolean, reason?: string) {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) throw new OrderError("Order not found", 404);
  if (order.status !== "pending_verification") throw new OrderError("This order was already handled", 409);

  if (!approve) {
    return db.order.update({
      where: { id: orderId },
      data: { status: "rejected", paymentStatus: "rejected", rejectReason: reason?.slice(0, 200) || null },
    });
  }
  const open = await db.shift.findFirst({ where: { branchId: order.branchId, status: "open" } });
  const updated = await db.order.update({
    where: { id: orderId },
    data: { status: "received", paymentStatus: "paid", verifiedAt: new Date(), shiftId: order.shiftId ?? open?.id },
  });
  await dispatchPrintJobs(orderId);
  return updated;
}

/**
 * Payment webhook: verifies the signature with the order's own branch secret (a key from one branch can never
 * settle another branch's order), then idempotently marks a pending_payment order paid and releases it to staff.
 */
export async function settlePayment(raw: string, headers: Headers) {
  const claimed = webhookOrderId(raw);
  const o = claimed ? await db.order.findUnique({ where: { id: claimed }, select: { branchId: true, total: true } }) : null;
  const r = o && verifyWebhook(raw, headers, o.branchId);
  if (!o || !r || r.orderId !== claimed) throw new OrderError("Invalid signature", 401);
  if (!r.success) return { ...r, applied: false };
  if (r.amount !== undefined && o.total !== r.amount) throw new OrderError("Paid amount does not match the order total", 409);
  // The status guard in the WHERE makes a duplicate webhook a no-op.
  const done = await db.order.updateMany({
    where: { id: r.orderId, status: "pending_payment" },
    data: { status: "received", paymentStatus: "paid" },
  });
  if (done.count === 1) {
    const order = await db.order.findUnique({ where: { id: r.orderId }, select: { isInStore: true } });
    if (order?.isInStore) await dispatchPrintJobs(r.orderId);
  }
  return { ...r, applied: done.count === 1 };
}
