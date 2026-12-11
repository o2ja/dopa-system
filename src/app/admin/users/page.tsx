import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/admin/ui";
import { UserManager } from "@/components/admin/users";
import { currentUser, visibleRoles } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Users" };

async function Users() {
  await connection();
  const me = (await currentUser())!;
  const [users, branches, sessions] = await Promise.all([
    // owners never see the super admin account (filtered here, never sent to the client)
    db.user.findMany({ where: { role: { in: visibleRoles(me.role) } }, orderBy: [{ role: "asc" }, { username: "asc" }], select: { id: true, username: true, name: true, role: true, branchId: true, isActive: true } }),
    db.branch.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
    db.session.groupBy({ by: ["userId"], where: { expiresAt: { gt: new Date() } }, _count: true }),
  ]);
  const devices = Object.fromEntries(sessions.map((s) => [s.userId, s._count]));
  return <UserManager users={users.map((u) => ({ ...u, devices: devices[u.id] ?? 0 }))} branches={branches} me={{ id: me.id, role: me.role }} />;
}

export default function UsersPage() {
  return (
    <>
      <PageHeader title="Users" sub="Owners manage owner and cashier accounts. Cashiers only open the POS of their own branch. Accounts are deactivated, never deleted." />
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Users />
      </Suspense>
    </>
  );
}
