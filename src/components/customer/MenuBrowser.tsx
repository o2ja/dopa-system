"use client";

import { Search } from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatJOD } from "@/lib/money";
import { prefersReduced } from "./motion";
import { AddButton, useOrdering } from "./ordering";
import { isCutout, photoFor } from "./showcase";
import { fromPrice, type BranchDTO, type CategoryDTO } from "./types";

const norm = (s: string) => s.toLowerCase().trim();
const isSize = (n: string) => !/^one\s*size$/i.test(n.trim());

export function MenuBrowser({ branch, categories, initialCategory }: { branch: BranchDTO; categories: CategoryDTO[]; initialCategory?: string }) {
  const { choose, sheet } = useOrdering(branch);
  const [query, setQuery] = useState("");
  const start = categories.find((c) => c.id === initialCategory)?.id ?? categories[0]?.id;
  const [active, setActive] = useState(start);
  const lock = useRef(0); // ignore scroll-spy while a tab click is scrolling
  const q = norm(query);

  const visible = useMemo(
    () => categories
      .map((c) => ({ ...c, items: q ? c.items.filter((i) => norm(i.name).includes(q) || norm(i.description).includes(q)) : c.items }))
      .filter((c) => c.items.length),
    [categories, q],
  );

  const scrollTo = (id: string, smooth: boolean) =>
    document.getElementById(`cat-${id}`)?.scrollIntoView({ behavior: smooth && !prefersReduced() ? "smooth" : "auto", block: "start" });

  // ?category= deep link: jump there once on mount.
  useEffect(() => {
    if (initialCategory && start) scrollTo(start, false);
  }, [initialCategory, start]);

  useEffect(() => {
    const els = visible.map((c) => document.getElementById(`cat-${c.id}`)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && Date.now() > lock.current && setActive(e.target.id.slice(4))),
      { rootMargin: "-160px 0px -65% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [visible]);

  // Keep the active tab in view inside the horizontal strip.
  useEffect(() => {
    document.querySelector(`[data-tab="${active}"]`)?.scrollIntoView({ inline: "center", block: "nearest", behavior: prefersReduced() ? "auto" : "smooth" });
  }, [active]);

  return (
    <div>
      <div className="sticky top-[4.25rem] z-30 -mx-4 border-y border-espresso/10 bg-cream/90 backdrop-blur-md md:-mx-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-2 md:flex-row md:items-center md:gap-6 md:px-6">
          <nav aria-label="Menu categories" className="scroll-thin flex min-w-0 flex-1 gap-1 overflow-x-auto">
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                data-tab={c.id}
                aria-current={!query.trim() && active === c.id} // no active tab while searching
                onClick={() => { setActive(c.id); lock.current = Date.now() + 900; setQuery(""); scrollTo(c.id, true); }}
                className="relative min-h-12 shrink-0 px-3 font-medium text-muted transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:origin-left after:scale-x-0 after:bg-espresso after:transition-transform after:duration-300 hover:text-espresso-2 focus-visible:outline-2 focus-visible:outline-espresso aria-[current=true]:text-espresso-2 aria-[current=true]:after:scale-x-100"
              >
                {c.name}
              </button>
            ))}
          </nav>
          <label className="relative mx-2 mb-2 block md:mx-0 md:mb-0 md:w-72">
            <span className="sr-only">Search the menu</span>
            <Search aria-hidden className="pointer-events-none absolute start-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search the menu"
              className="h-11 w-full rounded-full border border-espresso/15 bg-card ps-10 pe-4 outline-none placeholder:text-muted focus:border-espresso"
            />
          </label>
        </div>
      </div>

      {!branch.isOpen && (
        <p role="status" className="mt-6 rounded-card border border-line p-4 text-sm text-ink-2">
          {branch.name} is closed right now. You can browse the menu; ordering opens during opening hours.
        </p>
      )}

      {visible.length === 0 && <p role="status" className="py-20 text-center text-muted">Nothing matches &ldquo;{query}&rdquo;.</p>}

      {visible.map((c) => (
        <section key={c.id} id={`cat-${c.id}`} aria-labelledby={`h-${c.id}`} className="scroll-mt-40 pt-12">
          <h2 id={`h-${c.id}`} className="mb-6 flex items-baseline gap-3 font-display text-3xl font-extrabold tracking-tight text-espresso-2">{c.name}{c.nameAr && <span lang="ar" className="font-sans text-lg font-normal text-ink-2">{c.nameAr}</span>}<span className="tabular font-sans text-sm font-normal text-muted">{c.items.length}</span></h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {c.items.map((item) => {
              const { price, from } = fromPrice(item);
              const sold = !item.available;
              const sizes = item.variants.filter((v) => isSize(v.name));
              const meal = sizes.some((v) => /^meal/i.test(v.name));
              const photo = photoFor(item, c.name);
              return (
                <li key={item.id} className={`group flex overflow-hidden rounded-card border border-espresso/10 bg-card transition-[border-color,transform,box-shadow] duration-300 motion-safe:hover:-translate-y-0.5 ${sold ? "opacity-60" : "hover:border-espresso/30 hover:shadow-lift"}`}>
                  {photo && (
                    <div className="relative w-28 shrink-0 overflow-hidden bg-cream-2 sm:w-32">
                      <Image src={photo} alt="" fill sizes="192px" className={isCutout(photo) ? "object-contain p-3 transition-transform duration-500 motion-safe:group-hover:scale-105" : "object-cover"} />
                    </div>
                  )}
                  <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex-1 p-5 pb-3">
                    <h3 className="font-display text-xl font-extrabold leading-snug tracking-tight">{item.name}</h3>
                    {item.nameAr && <p lang="ar" className="text-sm text-muted">{item.nameAr}</p>}
                    {item.description && <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted">{item.description}</p>}
                    {sizes.length > 1 && (
                      <p className="mt-2 text-xs text-muted">{sizes.map((v) => v.name).join(" · ")}{meal ? " (meal +1 JD)" : ""}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-3 px-5 pb-4">
                    <span className="tabular whitespace-nowrap font-semibold">
                      {sold ? <span className="text-wine">Sold out today</span> : <>{from && <span className="me-1.5 text-sm font-normal text-muted">from</span>}{formatJOD(price)}</>}
                    </span>
                    {!sold && branch.isOpen && <AddButton item={item} onChoose={choose} />}
                  </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {sheet}
    </div>
  );
}
