import type { Metadata } from "next";
import { Suspense } from "react";
import { QrSheet } from "@/components/admin/qr-sheet";
import { PageHeader } from "@/components/admin/ui";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "QR codes" };

async function Sheet() {
  const all = await db.branch.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, slug: true, name: true, tableCount: true, isActive: true },
  });
  // Codes only for launched branches; a branch switched on in Branches & settings gets its codes here automatically.
  return <QrSheet branches={all.filter((b) => b.isActive)} hidden={all.filter((b) => !b.isActive).map((b) => b.name)} />;
}

export default function QrPage() {
  return (
    <>
      <div className="print:hidden">
        <PageHeader title="QR codes" sub="Four menu codes per branch for the counters (download as PNG), plus one card per table, ready to print and cut on A4." />
      </div>
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Sheet />
      </Suspense>
    </>
  );
}
