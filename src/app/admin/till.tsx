import { TillControl } from "@/components/admin/till-control";
import { db } from "@/lib/db";

/** Server half of the till panel (shown on /admin and /admin/shifts). Eligible: active owners/managers + that branch's cashiers. */
export async function Till() {
  const [branches, shifts, users] = await Promise.all([
    db.branch.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
    db.shift.findMany({ where: { status: "open" }, orderBy: { openedAt: "desc" } }),
    db.user.findMany({ where: { isActive: true }, orderBy: [{ role: "asc" }, { name: "asc" }], select: { id: true, name: true, role: true, branchId: true } }),
  ]);
  return (
    <TillControl
      branches={branches.map((b) => {
        const s = shifts.find((x) => x.branchId === b.id);
        return {
          ...b,
          shift: s ? { cashierId: s.cashierId, cashierName: s.cashierName, since: (s.cashierSince ?? s.openedAt).toISOString(), openedAt: s.openedAt.toISOString() } : null,
          staff: users.filter((u) => u.role !== "CASHIER" || u.branchId === b.id).map(({ id, name, role }) => ({ id, name, role })),
        };
      })}
    />
  );
}
