import { db } from "@/lib/db";
import { OrderError, settlePayment } from "@/lib/orders";
import { baseUrl, isMock, signMockWebhook } from "@/lib/payments";

// Mock hosted-page backend: signs a webhook exactly like a provider would and runs it through the real verify+apply path.
export async function POST(req: Request, ctx: RouteContext<"/api/payments/mock/[id]">) {
  const { id } = await ctx.params;
  const order = await db.order.findUnique({ where: { id }, select: { branchId: true } });
  if (!order || !isMock(order.branchId)) return new Response("Not found", { status: 404 });
  const ok = (await req.formData()).get("result") === "success";
  const { raw, headers } = signMockWebhook(id, ok, order.branchId);
  try {
    await settlePayment(raw, headers);
  } catch (e) {
    if (!(e instanceof OrderError)) throw e;
  }
  const path = ok ? `/order/${id}` : `/pay/mock/${id}?failed=1`;
  return Response.redirect(new URL(path, baseUrl()), 303);
}
