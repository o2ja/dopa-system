import type { Metadata } from "next";
import { Suspense } from "react";
import { BranchFilter } from "@/components/admin/branch-filter";
import { PageHeader } from "@/components/admin/ui";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";

/**
 * Owners never see super admin activity: rows by a super admin, or naming one (or the role), are dropped in the query.
 * ponytail: matches current super admin usernames only; a super admin's rows from before a rename stay visible.
 */
async function hideSuperAdmin() {
  const me = await currentUser();
  if (me?.role === "SUPER_ADMIN") return {};
  const names = (await db.user.findMany({ where: { role: "SUPER_ADMIN" }, select: { username: true } })).map((u) => u.username);
  return {
    NOT: [{ actor: { in: names } }, ...[...names, "SUPER_ADMIN"].map((n) => ({ detail: { contains: n, mode: "insensitive" as const } }))],
  };
}

export const metadata: Metadata = { title: "Audit log" };

const when = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Amman" });
const LABEL: Record<string, string> = {
  login: "Signed in", shift_open: "Shift opened", shift_close: "Shift closed", order_cancel: "Order cancelled / voided",
  user_create: "User created", user_update: "User changed",
};

// Read-only on purpose: audit rows are never edited or deleted. ponytail: newest 300, add paging when needed.
async function Log({ searchParams }: { searchParams: PageProps<"/admin/audit">["searchParams"] }) {
  const { branch } = await searchParams;
  const branchId = typeof branch === "string" ? branch : undefined;
  const hide = await hideSuperAdmin();
  const [branches, rows] = await Promise.all([
    db.branch.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
    db.auditLog.findMany({ where: { branchId, ...hide }, orderBy: { createdAt: "desc" }, take: 300, include: { branch: { select: { name: true } } } }),
  ]);
  return (
    <>
      <div className="mb-6"><BranchFilter base="/admin/audit" branches={branches} current={branchId} /></div>
      {!rows.length ? (
        <p className="text-sm text-muted">Nothing logged yet.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-card text-sm">
          {rows.map((r) => (
            <li key={r.id} className="grid gap-1 p-3 sm:grid-cols-[10rem_12rem_1fr] sm:gap-4 sm:p-4">
              <span className="tabular text-muted">{when.format(r.createdAt)}</span>
              <span className={`font-medium ${r.action === "order_cancel" ? "text-wine" : "text-ink"}`}>{LABEL[r.action] ?? r.action}</span>
              <span className="min-w-0 text-ink-2">
                <span className="font-semibold">{r.actor}</span>
                {r.branch && <span className="text-muted"> · {r.branch.name.replace(/^University of Jordan — /, "")}</span>}
                {r.detail && <span className="block text-muted">{r.detail}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default function AuditPage(props: PageProps<"/admin/audit">) {
  return (
    <>
      <PageHeader title="Audit log" sub="Sign-ins, shifts, cancelled orders and account changes. This history cannot be edited or deleted." />
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Log searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
