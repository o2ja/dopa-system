import { baseUrl } from "@/lib/payments";

// Providers send the customer back here; the tracker shows whether the payment went through.
export function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("order") ?? "";
  return Response.redirect(new URL(`/order/${encodeURIComponent(id)}`, baseUrl()), 303);
}
