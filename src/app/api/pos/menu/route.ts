import { NextResponse } from "next/server";
import { handle, posMenu, requireBranch } from "../_lib";

export function GET(req: Request) {
  return handle(async () => {
    const branch = await requireBranch(new URL(req.url).searchParams.get("branchId"));
    return NextResponse.json(await posMenu(branch.id));
  });
}
