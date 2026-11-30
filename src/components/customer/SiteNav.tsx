"use client";

import { Menu as MenuIcon, ShoppingBag, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cartCount, useCartLines, useHydrated } from "@/store/cart";
import { CartDrawer } from "./CartDrawer";
import type { BranchDTO } from "./types";

const links = [
  { href: "/", label: "Home", section: "" },
  { href: "/menu", label: "Menu", section: "" },
  { href: "/#about", label: "About", section: "about" },
  { href: "/#visit", label: "Visit", section: "visit" },
];

/** Sticky site header shared by / and /menu. The cart drawer shows the default branch's cart. */
export function SiteNav({ branch }: { branch: BranchDTO | null }) {
  const path = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [section, setSection] = useState("");
  const hydrated = useHydrated();
  const stored = useCartLines(branch?.slug ?? "");
  const lines = hydrated ? stored : [];
  const count = cartCount(lines);

  // On the home page, highlight About / Visit while their section is on screen.
  useEffect(() => {
    if (path !== "/") return;
    const els = ["about", "visit"].map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => setSection((s) => (e.isIntersecting ? e.target.id : s === e.target.id ? "" : s))),
      { rootMargin: "-40% 0px -50% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [path]);

  const current = (l: (typeof links)[number]) => (l.section ? path === "/" && section === l.section : l.href === "/" ? path === "/" && !section : path === l.href);
  const link = "inline-flex min-h-11 items-center px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ink aria-[current=page]:text-ink text-ink-2 hover:text-ink";

  return (
    <>
    <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-4 md:px-8">
        <Link href="/" className="inline-flex min-h-11 items-center font-display text-2xl font-medium tracking-tight focus-visible:outline-2 focus-visible:outline-ink">
          Dopa Cafe
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} aria-current={current(l) ? "page" : undefined} className={`${link} relative after:absolute after:inset-x-3 after:bottom-1 after:h-px after:origin-left after:scale-x-0 after:bg-ink after:transition-transform aria-[current=page]:after:scale-x-100`}>
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {branch && (
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open cart, ${count} ${count === 1 ? "item" : "items"}`}
              className="relative inline-flex size-11 items-center justify-center rounded-full border border-line transition-[background-color,border-color] hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              <ShoppingBag className="size-5" />
              {count > 0 && (
                <span key={count} className="tabular absolute -end-1 -top-1 grid min-w-5 place-items-center rounded-full bg-navy px-1 text-xs font-semibold text-paper motion-safe:animate-[bump_0.35s_ease-out]">
                  {count}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="site-menu"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            onClick={() => setMenuOpen((o) => !o)}
            className="inline-flex size-11 items-center justify-center rounded-full border border-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink md:hidden"
          >
            {menuOpen ? <X className="size-5" /> : <MenuIcon className="size-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav id="site-menu" aria-label="Mobile" className="border-t border-line bg-paper px-4 pb-4 md:hidden">
          <ul>
            {links.map((l) => (
              <li key={l.href} className="border-b border-line last:border-0">
                <Link href={l.href} onClick={() => setMenuOpen(false)} aria-current={current(l) ? "page" : undefined} className="flex min-h-12 items-center font-display text-xl text-ink-2 aria-[current=page]:text-ink">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

    </header>
      {cartOpen && branch && (
      <CartDrawer
        slug={branch.slug}
        lines={lines}
        checkoutHref={`/b/${branch.slug}/checkout`}
        canOrder={branch.isOpen}
        onClose={() => setCartOpen(false)}
      />
    )}
    </>
  );
}
