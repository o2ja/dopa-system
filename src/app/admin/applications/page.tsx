import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/admin/ui";
import { ROLES, SCHEDULE_LABEL } from "@/components/customer/careers";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Job applications" };

const when = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Amman" });
const roleTitle = (id: string) => ROLES.find((r) => r.id === id)?.title ?? id;

// ponytail: read-only inbox, newest 200. Add status changes / paging once volume needs it.
async function Applications() {
  const [apps, branches] = await Promise.all([
    db.jobApplication.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
    db.branch.findMany({ select: { slug: true, name: true } }),
  ]);
  const branchName = (slug: string) => branches.find((b) => b.slug === slug)?.name ?? "Either branch";
  if (!apps.length) return <p className="text-sm text-muted">No applications yet. They arrive here from the Careers page.</p>;

  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-card">
      {apps.map((a) => (
        <li key={a.id} className="grid gap-2 p-4 sm:grid-cols-[1fr_auto] sm:p-5">
          <div className="min-w-0">
            <p className="font-semibold text-ink">
              {a.name} <span className="font-normal text-muted">· {roleTitle(a.role)}</span>
            </p>
            <p className="mt-0.5 text-sm text-muted">
              {branchName(a.branchSlug)} · {SCHEDULE_LABEL[a.schedule as keyof typeof SCHEDULE_LABEL] ?? a.schedule}
              {a.experience && <> · {a.experience}</>}
            </p>
            {a.message && <p className="mt-2 whitespace-pre-line text-sm text-ink-2">{a.message}</p>}
          </div>
          <div className="flex flex-col gap-1 text-sm sm:items-end">
            <a href={`tel:${a.phone}`} className="tabular font-medium text-ink underline-offset-4 hover:underline">{a.phone}</a>
            {a.email && <a href={`mailto:${a.email}`} className="text-muted underline-offset-4 hover:underline">{a.email}</a>}
            <span className="tabular text-xs text-muted">{when.format(a.createdAt)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function ApplicationsPage() {
  return (
    <>
      <PageHeader title="Job applications" sub="Submitted from the public Careers page. Call or email applicants directly." />
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Applications />
      </Suspense>
    </>
  );
}
