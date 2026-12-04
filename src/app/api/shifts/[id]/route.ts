import { NextResponse } from "next/server";
import { assertBranchAccess, handle } from "../../pos/_lib";
import { shiftReport } from "../_report";

export function GET(_req: Request, ctx: RouteContext<"/api/shifts/[id]">) {
  return handle(async () => {
    const report = await shiftReport((await ctx.params).id);
    await assertBranchAccess(report.shift.branchId);
    return NextResponse.json(report);
  });
}
