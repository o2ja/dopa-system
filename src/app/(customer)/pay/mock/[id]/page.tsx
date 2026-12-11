import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { db } from "@/lib/db";
import { isMock, jod3 } from "@/lib/payments";
import { TopBar } from "@/components/customer/Brand";
import { MockCardForm } from "./MockCardForm";

export const metadata = { title: "Secure payment" };

export default async function MockPayPage({ params, searchParams }: PageProps<"/pay/mock/[id]">) {
  await connection(); // env is runtime-only: never let the build-time prerender decide mock mode
  const { id } = await params;
  const failed = (await searchParams).failed === "1";
  const order = await db.order.findUnique({ where: { id }, select: { number: true, total: true, status: true, branchId: true, branch: { select: { slug: true, name: true } } } });
  if (!order || !isMock(order.branchId)) notFound();
  if (order.status !== "pending_payment") redirect(`/order/${id}`);

  return (
    <>
    <TopBar action={<span className="text-sm text-muted">Test payment gateway</span>} />
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-10">
      <div className="relative overflow-hidden rounded-card border border-line bg-card p-6 md:p-8">
        <span className="absolute -end-10 top-5 rotate-45 bg-ink px-10 py-1 text-xs font-semibold tracking-widest text-paper uppercase">Test mode</span>
        <p className="text-sm text-muted">{order.branch.name}</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight">Secure card payment</h1>
        <div className="mt-5 flex items-baseline justify-between border-y border-line py-4">
          <span className="text-muted">Order <span className="tabular">#{order.number}</span></span>
          <span className="tabular font-display text-3xl font-extrabold tracking-tight">JOD {jod3(order.total)}</span>
        </div>
        {failed && (
          <p role="alert" className="mt-5 rounded-xl border border-wine/40 p-3 font-medium text-wine">Payment declined — try again</p>
        )}
        <MockCardForm action={`/api/payments/mock/${id}`} />
        <Link href={`/b/${order.branch.slug}`} className="mt-5 inline-flex min-h-11 items-center text-muted underline underline-offset-4 hover:text-ink">
          Back to the menu
        </Link>
      </div>
      <p className="mt-4 text-center text-sm text-muted">No real card is charged. This page appears only while payments run in mock mode.</p>
    </main>
    </>
  );
}
