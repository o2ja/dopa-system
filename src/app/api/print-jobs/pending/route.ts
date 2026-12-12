import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { bridgeAuthorized, bridgeBranch, noBranch, unauthorized } from "../_auth";

export async function GET(req: Request) {
  if (!bridgeAuthorized(req)) return unauthorized();
  const branch = await bridgeBranch(req);
  if (!branch) return noBranch();

  const v2 = Number(req.headers.get("x-bridge-version")) >= 2;
  const rows = await db.printJob.findMany({
    // "local" = the till is printing it itself; if it never reported back, take it over after a minute
    where: {
      branchId: branch.id,
      OR: [{ status: "pending" }, { status: "local", createdAt: { lt: new Date(Date.now() - 60_000) } }],
      // Bridges before version 2 print a queued Z-report as an empty ticket and report success, so they never get one.
      // Version 2 skips stale ones: upgrading a till must not print a pile of old reports (any of them can be reprinted).
      AND: { OR: [{ jobType: { not: "z_report" } }, ...(v2 ? [{ createdAt: { gte: new Date(Date.now() - 12 * 3600_000) } }] : [])] },
    },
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
