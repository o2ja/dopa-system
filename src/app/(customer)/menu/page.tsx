import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { getBranches, getMenu } from "@/components/customer/data";
import { MenuBrowser } from "@/components/customer/MenuBrowser";
import { SiteFooter } from "@/components/customer/SiteFooter";
import { SiteNav } from "@/components/customer/SiteNav";

export const metadata: Metadata = { title: "Menu", description: "The full Dopa menu: coffee, cold bar, smoothies, burgers, manakeesh, pizza and pasta. Prices in JOD." };

export default function MenuPage({ searchParams }: PageProps<"/menu">) {
  return (
    <Suspense fallback={<div className="flex-1 bg-cream" aria-busy aria-label="Loading menu" />}>
      <MenuContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MenuContent({ searchParams }: Pick<PageProps<"/menu">, "searchParams">) {
  await connection(); // live availability
  const sp = await searchParams;
  const cat = Array.isArray(sp.category) ? sp.category[0] : sp.category;
  const branches = await getBranches();
  const wanted = Array.isArray(sp.branch) ? sp.branch[0] : sp.branch;
  const current = branches.find((b) => b.slug === wanted) ?? branches[0];
  const menu = current ? await getMenu(current.slug) : null;
  const count = menu?.categories.reduce((n, c) => n + c.items.length, 0) ?? 0;

  return (
    <div className="flex flex-1 flex-col bg-cream">
      <SiteNav branch={menu?.branch ?? null} />
      <header className="relative overflow-hidden">
        <div aria-hidden className="doodles pointer-events-none absolute inset-0 opacity-[0.045] [mask-image:linear-gradient(to_bottom,black_55%,transparent)]" />
        <div className="relative mx-auto grid w-full max-w-7xl items-end gap-8 px-4 py-12 md:grid-cols-[1fr_auto] md:px-8 md:py-16">
          <div>
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-gold">The menu</p>
            <h1 className="font-display text-5xl font-medium leading-[1.02] tracking-[-0.03em] text-espresso-2 md:text-7xl">Everything we make</h1>
            <p className="mt-5 max-w-lg text-ink-2">
              {count} items across {menu?.categories.length ?? 0} sections, prices in JOD. Pick your branch, add items, then check out from your cart.
            </p>
            {branches.length > 1 && (
              <nav aria-label="Branch" className="mt-6 flex flex-wrap gap-2">
                {branches.map((b) => (
                  <Link
                    key={b.slug}
                    href={`/menu?branch=${b.slug}`}
                    replace
                    scroll={false}
                    aria-current={b.slug === current?.slug ? "true" : undefined}
                    className={`inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-semibold transition-colors ${b.slug === current?.slug ? "border-espresso-2 bg-espresso-2 text-cream" : "border-line text-ink-2 hover:border-espresso-2"}`}
                  >
                    {b.name.replace(/^University of Jordan — /, "")}
                  </Link>
                ))}
              </nav>
            )}
          </div>
          <Image src="/images/brand/logo-mark-dark.png" alt="" width={112} height={115} className="hidden w-28 opacity-90 md:block" priority />
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 md:px-8">
        {menu && <MenuBrowser branch={menu.branch} categories={menu.categories} initialCategory={cat} />}
      </main>
      <SiteFooter branches={branches} />
    </div>
  );
}
