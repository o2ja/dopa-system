import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";

/** Bridge auth: shared secret in `x-bridge-secret`. Unset env = always rejected. */
export function bridgeAuthorized(req: Request) {
  const secret = process.env.BRIDGE_SECRET;
  const given = req.headers.get("x-bridge-secret");
  if (!secret || !given) return false;
  const a = Buffer.from(secret);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** The bridge's own branch (`x-branch-id`: slug or id). Every query is scoped to it, so one branch never sees the other's jobs. */
export async function bridgeBranch(req: Request) {
  const key = req.headers.get("x-branch-id");
  if (!key) return null;
  return db.branch.findFirst({
    where: { OR: [{ id: key }, { slug: key }] },
    select: { id: true, slug: true, coffeePrinterIp: true, kitchenPrinterIp: true, pizzaPrinterIp: true, cashierPrinterIp: true },
  });
}

export const unauthorized = () => Response.json({ error: "unauthorized" }, { status: 401 });
export const noBranch = () => Response.json({ error: "x-branch-id header missing or unknown branch" }, { status: 400 });
