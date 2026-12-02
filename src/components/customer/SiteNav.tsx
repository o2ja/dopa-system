"use client";

import { Menu as MenuIcon, ShoppingBag, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cartCount, useCartLines, useHydrated } from "@/store/cart";
import { CartDrawer } from "./CartDrawer";
import type { BranchDTO } from "./types";

const links = [
  { href: "/", label: "Home", section: "" },
  { href: "/menu", label: "Menu", section: "" },
  { href: "/#story", label: "Our story", section: "story" },
  { href: "/#visit", label: "Visit", section: "visit" },
  { href: "/careers", label: "Careers", section: "" },
];

/** The Dopa lockup: cup mark + DOPA wordmark, both cut from the official logo. */
export function Logo({ light = false, className = "" }: { light?: boolean; className?: string }) {
  const tone = light ? "light" : "dark";
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <Image src={`/images/brand/logo-mark-${tone}.png`} alt="" width={400} height={412} className="h-9 w-auto" priority />
      <Image src={`/images/brand/wordmark-${tone}.png`} alt="Dopa" width={900} height={221} className="h-[1.15rem] w-auto" priority />
    </span>
  );
}

/** Sticky site header shared by /, /menu and /careers. The cart drawer shows the default branch's cart. */
export function SiteNav({ branch }: { branch: BranchDTO | null }) {
  const path = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [section, setSection] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const hydrated = useHydrated();
  const stored = useCartLines(branch?.slug ?? "");
  const lines = hydrated ? stored : [];
  const count = cartCount(lines);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  // On the home page, highlight Story / Visit while their section is on screen.
  useEffect(() => {
    if (path !== "/") return;
    const els = ["story", "visit"].map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => setSection((s) => (e.isIntersecting ? e.target.id : s === e.target.id ? "" : s))),
      { rootMargin: "-40% 0px -50% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [path]);

  const current = (l: (typeof links)[number]) =>
    l.section ? path === "/" && section === l.section : l.href === "/" ? path === "/" && !section : path.startsWith(l.href);
  const link = "inline-flex min-h-11 items-center px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-espresso aria-[current=page]:text-espresso-2 text-ink-2 hover:text-espresso-2";

  return (
    <>
      <header className={`sticky top-0 z-40 border-b transition-[background-color,border-color] duration-300 ${scrolled || menuOpen ? "border-espresso/10 bg-cream/90 backdrop-blur-md" : "border-transparent bg-cream"}`}>
        <div className="mx-auto flex h-[4.25rem] w-full max-w-7xl items-center justify-between gap-4 px-4 md:px-8">
          <Link href="/" aria-label="Dopa, home" className="inline-flex min-h-11 items-center focus-visible:outline-2 focus-visible:outline-espresso">
            <Logo />
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {links.map((l) => (
              <Link key={l.href} href={l.href} aria-current={current(l) ? "page" : undefined} className={`${link} relative after:absolute after:inset-x-3 after:bottom-1.5 after:h-px after:origin-left after:scale-x-0 after:bg-espresso after:transition-transform after:duration-300 hover:after:scale-x-100 aria-[current=page]:after:scale-x-100`}>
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
                className="relative inline-flex size-11 items-center justify-center rounded-full border border-espresso/15 transition-[background-color,border-color] hover:border-espresso hover:bg-cream-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-espresso"
              >
                <ShoppingBag className="size-5" />
                {count > 0 && (
                  <span key={count} className="tabular absolute -end-1 -top-1 grid min-w-5 place-items-center rounded-full bg-espresso px-1 text-xs font-semibold text-cream motion-safe:animate-[bump_0.35s_ease-out]">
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
              className="inline-flex size-11 items-center justify-center rounded-full border border-espresso/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-espresso md:hidden"
            >
              {menuOpen ? <X className="size-5" /> : <MenuIcon className="size-5" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav id="site-menu" aria-label="Mobile" className="border-t border-espresso/10 px-4 pb-4 md:hidden">
            <ul>
              {links.map((l) => (
                <li key={l.href} className="border-b border-espresso/10 last:border-0">
                  <Link href={l.href} onClick={() => setMenuOpen(false)} aria-current={current(l) ? "page" : undefined} className="flex min-h-13 items-center font-display text-2xl text-ink-2 aria-[current=page]:text-espresso">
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
