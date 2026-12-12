import { createOrder, OrderError } from "@/lib/orders";
import { createPaymentSession } from "@/lib/payments";
import { removeUpload, saveImage, UploadError } from "@/lib/uploads";
import type { CartLineInput, CreateOrderInput } from "@/types";

const PHONE = /^07[789]\d{7}$/;
const bad = (error: string, status = 400) => Response.json({ error }, { status });
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function parseLines(raw: unknown): CartLineInput[] | null {
  if (!Array.isArray(raw)) return null;
  const lines: CartLineInput[] = [];
  for (const l of raw) {
    if (!l || typeof l !== "object" || typeof l.menuItemId !== "string") return null;
    if (!Number.isInteger(l.quantity)) return null;
    if (l.modifierIds !== undefined && !(Array.isArray(l.modifierIds) && l.modifierIds.every((m: unknown) => typeof m === "string"))) return null;
    lines.push({
      menuItemId: l.menuItemId,
      variantId: typeof l.variantId === "string" ? l.variantId : null,
      modifierIds: l.modifierIds ?? [],
      quantity: l.quantity,
      notes: str(l.notes, 200),
    });
  }
  return lines;
}

/**
 * Public customer orders only: source is qr (table) or pickup. POS orders go through /api/pos.
 * JSON, or multipart with an "order" JSON field + a "receipt" image (required for CliQ).
 * Which methods a branch accepts is checked in createOrder against its DB switches.
 */
export async function POST(req: Request) {
  const multipart = req.headers.get("content-type")?.startsWith("multipart/form-data");
  const form = multipart ? await req.formData().catch(() => null) : null;
  const raw = form ? form.get("order") : null;
  const body = form ? (typeof raw === "string" ? await new Response(raw).json().catch(() => null) : null) : await req.json().catch(() => null);
  if (!body || typeof body !== "object") return bad("Invalid request");

  const items = parseLines(body.items);
  if (!items) return bad("Invalid cart data");
  if (typeof body.branchId !== "string") return bad("Branch is required");
  if (body.source !== "qr" && body.source !== "pickup") return bad("Invalid order source");
  if (!["cash", "card", "cliq"].includes(body.paymentMethod)) return bad("Choose a payment method");
  const online = body.paymentMethod === "card"; // card on the website = the online gateway

  const input: CreateOrderInput = {
    branchId: body.branchId,
    source: body.source,
    paymentMethod: body.paymentMethod,
    items,
    notes: str(body.notes, 300),
  };

  if (body.source === "qr") {
    input.tableNumber = Number(body.tableNumber);
  } else {
    const name = str(body.customerName, 80);
    const phone = str(body.customerPhone, 20);
    const pickup = typeof body.pickupTime === "string" ? new Date(body.pickupTime) : null;
    if (!name) return bad("Name is required");
    if (!PHONE.test(phone)) return bad("Invalid phone number (07XXXXXXXX)");
    Object.assign(input, { customerName: name, customerPhone: phone });
    if (body.isInStore === true) {
      // already in the shop: no slot to check, createOrder stamps "now"
      input.isInStore = true;
      if (body.tableNumber != null) input.tableNumber = Number(body.tableNumber);
    } else {
      if (!pickup || Number.isNaN(+pickup) || +pickup < Date.now() - 60_000 || +pickup > Date.now() + 24 * 3600_000)
        return bad("Invalid pickup time");
      input.pickupTime = pickup.toISOString();
    }
  }

  let receiptUrl: string | null = null;
  try {
    if (body.paymentMethod === "cliq") input.receiptUrl = receiptUrl = await saveImage(form?.get("receipt"), "receipt-");
    const order = await createOrder(input);
    // If the provider is down the order stays pending_payment; the tracker offers "Pay now" to retry.
    if (!online) return Response.json({ id: order.id, redirectUrl: `/order/${order.id}` }, { status: 201 });
    const pay = await createPaymentSession(order).catch((e) => (console.error(e), null));
    return Response.json({ id: order.id, redirectUrl: pay?.redirectUrl ?? `/order/${order.id}` }, { status: 201 });
  } catch (e) {
    if (receiptUrl) await removeUpload(receiptUrl); // the order was refused: don't keep the screenshot
    if (e instanceof UploadError) return bad(e.message === "No image attached" ? "Please upload your CliQ receipt" : e.message, e.status);
    if (e instanceof OrderError) return bad(e.message, e.status);
    console.error(e);
    return bad("Couldn't create the order, please try again", 500);
  }
}
