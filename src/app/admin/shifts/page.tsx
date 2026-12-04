import type { Metadata } from "next";
import { Suspense } from "react";
import { liveTotals } from "@/app/api/shifts/_report";
import { BranchFilter } from "@/components/admin/branch-filter";
import { PageHeader } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { formatJOD } from "@/lib/money";
import { Till } from "../till";

export const metadata: Metadata = { title: "Shifts & Z-reports" };

const when = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Amman" });

// ponytail: newest 60 shifts, no paging; add a date range when history outgrows it.
async function Shifts({ searchParams }: { searchParams: PageProps<"/admin/shifts">["searchParams"] }) {
  const { branch } = await searchParams;
  const branchId = typeof branch === "string" ? branch : undefined;
  const [branches, shifts] = await Promise.all([
    db.branch.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
    db.shift.findMany({ where: { branchId }, orderBy: { openedAt: "desc" }, take: 60, include: { branch: { select: { name: true } } } }),
  ]);
  const rows = await Promise.all(
    shifts.map(async (s) => {
      const t = s.status === "closed" ? { cash: s.cashSales, cliq: s.cliqSales, card: s.cardSales, orderCount: s.orderCount } : await liveTotals(s.id);
      return { ...s, ...t, expected: s.expectedCash ?? s.openingFloat + t.cash };
    }),
  );

  return (
    <>
      <Till />
      <div className="mb-6"><BranchFilter base="/admin/shifts" branches={branches} current={branchId} /></div>
      {!rows.length ? (
        <p className="text-sm text-muted">No shifts yet. Open one above, or a cashier opens one from the POS.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-card">
          <table className="w-full min-w-[60rem] text-sm">
            <thead className="text-left text-xs text-muted">
              <tr className="border-b border-line">
                {["Branch", "Opened", "Closed", "Cashier", "Orders", "Cash", "CliQ", "Card", "Total", "Expected cash", "Counted", "Variance"].map((h) => (
                  <th key={h} className="p-3 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="tabular divide-y divide-line">
              {rows.map((s) => (
                <tr key={s.id}>
                  <td className="p-3 font-sans">{s.branch.name.replace(/^University of Jordan — /, "")}</td>
                  <td className="p-3">{when.format(s.openedAt)}</td>
                  <td className="p-3">{s.closedAt ? when.format(s.closedAt) : <span className="font-medium text-sage">Open</span>}</td>
                  <td className="p-3">{s.cashierName}{s.closedBy && s.closedBy !== s.cashierName && <span className="block text-xs text-muted">closed by {s.closedBy}</span>}</td>
                  <td className="p-3">{s.orderCount}</td>
                  <td className="p-3">{formatJOD(s.cash)}</td>
                  <td className="p-3">{formatJOD(s.cliq)}</td>
                  <td className="p-3">{formatJOD(s.card)}</td>
                  <td className="p-3 font-semibold">{formatJOD(s.cash + s.cliq + s.card)}</td>
                  <td className="p-3">{formatJOD(s.expected)}</td>
                  <td className="p-3">{s.actualCash == null ? "—" : formatJOD(s.actualCash)}</td>
                  <td className={`p-3 font-medium ${!s.variance ? "" : s.variance < 0 ? "text-wine" : "text-sage"}`}>{s.variance == null ? "—" : formatJOD(s.variance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default function ShiftsPage(props: PageProps<"/admin/shifts">) {
  return (
    <>
      <PageHeader title="Shifts & Z-reports" sub="Put someone on each branch's till, or hand it over mid-shift. Open shifts show live totals; closed shifts show the stored Z-report." />
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Shifts searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
