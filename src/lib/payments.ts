import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Provider-agnostic online card payments. One file, three adapters (paytabs | tap | mock).
 * Every branch has its own merchant account: credentials are read per branch only, never from a shared key.
 *   PAYMENT_PROVIDER_<BRANCH>, PAYMENT_PROFILE_ID_<BRANCH>, PAYMENT_API_KEY_<BRANCH>, PAYMENT_WEBHOOK_SECRET_<BRANCH>
 *   with <BRANCH> = branch id upper-cased, e.g. PAYMENT_API_KEY_IT_SCIENCE, PAYMENT_API_KEY_AGRICULTURE.
 * Global: PAYMENT_MODE (mock), PUBLIC_BASE_URL.
 */
const env = (k: string) => process.env[k]?.trim() ?? "";
export const branchEnvKey = (k: string, branchId: string) => `${k}_${branchId.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`;
const benv = (k: string, branchId: string) => env(branchEnvKey(k, branchId));
// Mock must be explicit in production: otherwise an empty key would let anyone "pay" via /api/payments/mock.
export const isMock = (branchId?: string) =>
  env("PAYMENT_MODE") === "mock" || (process.env.NODE_ENV !== "production" && (!branchId || !benv("PAYMENT_API_KEY", branchId)));
const provider = (branchId: string) => (isMock(branchId) ? "mock" : benv("PAYMENT_PROVIDER", branchId) || "paytabs");
export const baseUrl = () => env("PUBLIC_BASE_URL") || "http://localhost:3000";

export const jod3 = (fils: number) => (fils / 1000).toFixed(3);
export const hmac = (secret: string, data: string) => createHmac("sha256", secret).update(data).digest("hex");
export const safeEq = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};
const mockSecret = (branchId: string) => benv("PAYMENT_WEBHOOK_SECRET", branchId) || "dev-mock-secret";

export type PayOrder = { id: string; number: number; total: number; branchId: string };
export type PaymentResult = { orderId: string; success: boolean; ref: string; amount?: number }; // amount in fils, from real providers

export async function createPaymentSession(order: PayOrder): Promise<{ redirectUrl: string }> {
  const b = order.branchId;
  const p = provider(b);
  const env = (k: string) => benv(k, b);
  const hook = `${baseUrl()}/api/payments/webhook`;
  const back = `${baseUrl()}/api/payments/return?order=${order.id}`;
  if (p === "mock") return { redirectUrl: `/pay/mock/${order.id}` };

  if (p === "paytabs") {
    const res = await fetch("https://secure-jordan.paytabs.com/payment/request", {
      method: "POST",
      headers: { authorization: env("PAYMENT_API_KEY"), "content-type": "application/json" },
      body: JSON.stringify({
        profile_id: env("PAYMENT_PROFILE_ID"),
        tran_type: "sale",
        tran_class: "ecom",
        cart_id: order.id,
        cart_currency: "JOD",
        cart_amount: jod3(order.total),
        cart_description: `Order #${order.number}`,
        callback: hook,
        return: back,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.redirect_url) throw new Error("PayTabs rejected the payment request");
    return { redirectUrl: data.redirect_url };
  }

  if (p === "tap") {
    const res = await fetch("https://api.tap.company/v2/charges", {
      method: "POST",
      headers: { authorization: `Bearer ${env("PAYMENT_API_KEY")}`, "content-type": "application/json" },
      body: JSON.stringify({
        amount: Number(jod3(order.total)),
        currency: "JOD",
        description: `Order #${order.number}`,
        customer: { first_name: "Guest" },
        source: { id: "src_all" },
        reference: { order: order.id },
        redirect: { url: back },
        post: { url: hook },
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.transaction?.url) throw new Error("Tap rejected the payment request");
    return { redirectUrl: data.transaction.url };
  }
  throw new Error(`Unknown PAYMENT_PROVIDER "${p}"`);
}

/** The order a webhook claims to be about (unverified: only used to find which branch's secret must sign it). */
export function webhookOrderId(raw: string): string | null {
  try {
    const b = JSON.parse(raw);
    const id = b.orderId ?? b.cart_id ?? b.reference?.order; // mock | paytabs | tap
    return typeof id === "string" && id ? id : null;
  } catch {
    return null;
  }
}

/** Verifies with the order's own branch credentials. Returns null when the signature is invalid or the body is unusable. */
export function verifyWebhook(raw: string, headers: Headers, branchId: string): PaymentResult | null {
  let b;
  try {
    b = JSON.parse(raw);
  } catch {
    return null;
  }
  const p = provider(branchId);
  const env = (k: string) => benv(k, branchId);

  if (p === "mock") {
    if (!safeEq(headers.get("x-mock-signature") ?? "", hmac(mockSecret(branchId), raw))) return null;
    return { orderId: String(b.orderId), success: !!b.success, ref: String(b.ref ?? "") };
  }
  if (p === "paytabs") {
    if (!safeEq(headers.get("signature") ?? "", hmac(env("PAYMENT_API_KEY"), raw))) return null;
    return { orderId: String(b.cart_id), success: b.payment_result?.response_status === "A", ref: String(b.tran_ref ?? ""), amount: Math.round(Number(b.cart_amount) * 1000) };
  }
  if (p === "tap") {
    // ponytail: hashstring layout follows Tap's docs from memory; confirm against Tap's sandbox before going live.
    const s = `x_id${b.id}x_amount${Number(b.amount).toFixed(3)}x_currency${b.currency}x_gateway_reference${b.reference?.gateway}x_payment_reference${b.reference?.payment}x_status${b.status}x_created${b.transaction?.created}`;
    if (!safeEq(headers.get("hashstring") ?? "", hmac(env("PAYMENT_WEBHOOK_SECRET") || env("PAYMENT_API_KEY"), s))) return null;
    return { orderId: String(b.reference?.order), success: b.status === "CAPTURED", ref: String(b.id ?? ""), amount: Math.round(Number(b.amount) * 1000) };
  }
  return null;
}

/** Signed mock webhook (what a real provider would send); used only by the mock hosted page. */
export function signMockWebhook(orderId: string, success: boolean, branchId: string) {
  const raw = JSON.stringify({ orderId, success, ref: `mock_${Date.now()}` });
  return { raw, headers: new Headers({ "x-mock-signature": hmac(mockSecret(branchId), raw) }) };
}
