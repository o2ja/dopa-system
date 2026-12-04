import type { Metadata } from "next";
import { Suspense } from "react";
import { Dashboard } from "@/components/admin/dashboard";
import { Till } from "./till";

export const metadata: Metadata = { title: "Live sales" };

async function Live({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const { range, branch } = await searchParams;
  return <Dashboard range={range === "7d" ? "7d" : "today"} branch={typeof branch === "string" ? branch : undefined} till={<Till />} />;
}

export default function AdminPage(props: PageProps<"/admin">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <Live searchParams={props.searchParams} />
    </Suspense>
  );
}
