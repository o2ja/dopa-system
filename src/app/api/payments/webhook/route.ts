import { OrderError, settlePayment } from "@/lib/orders";

// Public on purpose (not in proxy.ts matcher): authenticity comes from the provider signature.
export async function POST(req: Request) {
  try {
    const r = await settlePayment(await req.text(), req.headers);
    return Response.json({ ok: true, applied: r.applied });
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ error: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ error: "Webhook failed" }, { status: 500 });
  }
}
