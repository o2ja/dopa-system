import { db } from "@/lib/db";
import { baseUrl, createPaymentSession } from "@/lib/payments";

export async function GET(_req: Request, ctx: RouteContext<"/api/payments/retry/[id]">) {
  const { id } = await ctx.params;
  const order = await db.order.findUnique({ where: { id }, select: { id: true, number: true, total: true, status: true, branchId: true } });
  const to = (path: string) => Response.redirect(new URL(path, baseUrl()), 303);
  if (!order || order.status !== "pending_payment") return to(`/order/${encodeURIComponent(id)}`);
  try {
    return to((await createPaymentSession(order)).redirectUrl);
  } catch (e) {
    console.error(e);
    return to(`/order/${order.id}`);
  }
}
