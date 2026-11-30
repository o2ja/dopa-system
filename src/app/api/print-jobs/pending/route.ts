import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { bridgeAuthorized, unauthorized } from "../_auth";

export async function GET(req: Request) {
  if (!bridgeAuthorized(req)) return unauthorized();
  const key = new URL(req.url).searchParams.get("branchId");
  if (!key) return NextResponse.json({ error: "branchId required" }, { status: 400 });

  const branch = await db.branch.findFirst({
    where: { OR: [{ id: key }, { slug: key }] },
    select: { id: true, slug: true, coffeePrinterIp: true, kitchenPrinterIp: true, pizzaPrinterIp: true, cashierPrinterIp: true },
  });
  if (!branch) return NextResponse.json({ error: "branch not found" }, { status: 404 });

  const rows = await db.printJob.findMany({
    // "local" = the till is printing it itself; if it never reported back, take it over after a minute
    where: { branchId: branch.id, OR: [{ status: "pending" }, { status: "local", createdAt: { lt: new Date(Date.now() - 60_000) } }] },
    orderBy: { createdAt: "asc" },
    take: 20,
  });
  const jobs = rows.map((j) => ({
    id: j.id,
    station: j.station,
    jobType: j.jobType,
    openCashDrawer: j.openCashDrawer,
    payload: JSON.parse(j.payload) as unknown,
    attempts: j.attempts,
    createdAt: j.createdAt,
  }));
  return NextResponse.json({ branch, jobs });
}
