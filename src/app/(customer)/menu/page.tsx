import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getBranches, getMenu } from "@/components/customer/data";
import { MenuBrowser } from "@/components/customer/MenuBrowser";
import { SiteFooter } from "@/components/customer/SiteFooter";
import { SiteNav } from "@/components/customer/SiteNav";

export const metadata: Metadata = { title: "Menu" };

export default function MenuPage({ searchParams }: PageProps<"/menu">) {
  return (
    <Suspense fallback={<div className="flex-1" aria-busy aria-label="Loading menu" />}>
      <MenuContent searchParams={searchParams} />
    </Suspense>
  );
}

async function MenuContent({ searchParams }: Pick<PageProps<"/menu">, "searchParams">) {
  await connection(); // live availability
  const sp = await searchParams;
  const cat = Array.isArray(sp.category) ? sp.category[0] : sp.category;
  const first = (await getBranches())[0];
  const menu = first ? await getMenu(first.slug) : null;

  return (
    <>
      <SiteNav branch={menu?.branch ?? null} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 md:px-8">
        <header className="py-12 md:py-16">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-gold">The menu</p>
          <h1 className="font-display text-5xl font-medium leading-[1.02] tracking-[-0.03em] md:text-6xl">Everything we make</h1>
          <p className="mt-4 max-w-lg text-muted">Prices in JOD. Showing the {menu?.branch.name ?? "cafe"} menu; add items, then check out from your cart.</p>
        </header>
        {menu && <MenuBrowser branch={menu.branch} categories={menu.categories} initialCategory={cat} />}
      </main>
      <SiteFooter />
    </>
  );
}
