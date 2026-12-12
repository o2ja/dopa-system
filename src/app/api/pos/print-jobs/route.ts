import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";
import { OrderError } from "@/lib/orders";
import { assertBranchAccess, handle, readJson } from "../_lib";

const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 20) : []);

/** Did a queued job come out yet? Lets the till open the browser print when no bridge picks the Z-report up. */
export function GET(req: Request) {
  return handle(async () => {
    const job = await db.printJob.findUnique({ where: { id: new URL(req.url).searchParams.get("id") ?? "" }, select: { status: true, branchId: true } });
    if (!job) throw new OrderError("Print job not found", 404);
    await assertBranchAccess(job.branchId);
    return NextResponse.json({ status: job.status });
  });
}

/** The till reports what its local bridge printed; the rest goes to the polled queue. Only touches "local" jobs. */
export function POST(req: Request) {
  return handle(async () => {
    const b = await readJson(req);
    const user = await currentUser();
    const mine = user?.role === "CASHIER" ? { branchId: user.branchId ?? "" } : {};
    await db.$transaction([
      db.printJob.updateMany({ where: { id: { in: ids(b.printed) }, status: "local", ...mine }, data: { status: "printed", printedAt: new Date() } }),
      db.printJob.updateMany({ where: { id: { in: ids(b.failed) }, status: "local", ...mine }, data: { status: "pending" } }),
    ]);
    return NextResponse.json({ ok: true });
  });
}
