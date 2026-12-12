import { NextResponse } from "next/server";
import { printZReport } from "@/lib/print-dispatcher";
import { assertBranchAccess, handle, readJson, toLocalJob } from "../../../pos/_lib";
import { shiftReport } from "../../_report";

/** Closed shift: reprints the Z-report frozen at close. Open shift: prints the live report. Always on the branch's cashier printer. */
export function POST(req: Request, ctx: RouteContext<"/api/shifts/[id]/print">) {
  return handle(async () => {
    const { shift, z } = await shiftReport((await ctx.params).id);
    await assertBranchAccess(shift.branchId);
    const b = await readJson(req);
    const job = await printZReport(shift.branchId, z, { reprint: shift.status === "closed", local: b.localPrint === true });
    return NextResponse.json({ job: toLocalJob(job) });
  });
}
