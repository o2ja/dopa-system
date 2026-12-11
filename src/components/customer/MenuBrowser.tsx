"use client";

import { Search } from "lucide-react";
import Image from "next/image";
import { useMemo, useState } from "react";
import { formatJOD } from "@/lib/money";
import { MENU_LIST_ID, MenuNav, useMenuNav } from "./MenuNav";
import { AddButton, useOrdering } from "./ordering";
import { photoFor } from "./showcase";
import { canOrder, fromPrice, type BranchDTO, type CategoryDTO } from "./types";

const norm = (s: string) => s.toLowerCase().trim();
const isSize = (n: string) => !/^one\s*size$/i.test(n.trim());

export function MenuBrowser({ branch, categories, initialCategory }: { branch: BranchDTO; categories: CategoryDTO[]; initialCategory?: string }) {
  const { choose, sheet } = useOrdering(branch);
  const [query, setQuery] = useState("");
  const nav = useMenuNav(categories, "all", initialCategory);
  const q = norm(query);

  // Search looks across the whole menu; otherwise one category at a time.
  const visible = useMemo(
    () =>
      q
        ? categories
            .map((c) => ({ ...c, items: c.items.filter((i) => norm(i.name).includes(q) || i.nameAr.includes(query.trim()) || norm(i.description).includes(q)) }))
            .filter((c) => c.items.length)
        : nav.active ? [nav.active] : [],
    [categories, q, query, nav.active],
  );

  return (
    <div>
      <div className="sticky top-[4.25rem] z-30 -mx-4 bg-cream md:-mx-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-2 md:flex-row md:items-center md:gap-6 md:px-6">
          <MenuNav nav={nav} className="min-w-0 flex-1 px-2 pt-2 md:px-0" />
          <label className="relative mx-2 mb-2 block md:mx-0 md:mb-0 md:w-72 md:self-end">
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

      {!canOrder(branch) && (
        <p role="status" className="mt-6 rounded-card bg-cream-2 p-4 text-ink-2">
          {branch.isOpen ? branch.orderingPausedMessage : `${branch.name} is closed right now. You can browse the menu; ordering opens during opening hours.`}
        </p>
      )}

      {visible.length === 0 && <p role="status" className="py-20 text-center text-muted">Nothing matches &ldquo;{query}&rdquo;.</p>}

      <div id={MENU_LIST_ID} className="scroll-mt-56">
      {visible.map((c) => (
        <section key={c.id} id={`cat-${c.id}`} aria-labelledby={`h-${c.id}`} className="pt-8">
          <div className="mb-6 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 id={`h-${c.id}`} className="font-display text-3xl font-extrabold tracking-tight text-espresso-2">{c.name}</h2>
            {c.nameAr && <span lang="ar" className="text-lg text-ink-2">{c.nameAr}</span>}
            <span className="tabular text-sm text-muted">{c.items.length}</span>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {c.items.map((item) => {
              const { price, from } = fromPrice(item);
              const sold = !item.available;
              const sizes = item.variants.filter((v) => isSize(v.name));
              const meal = item.groups.some((g) => g.modifiers.some((m) => /meal/i.test(m.name)));
              const photo = branch.showMenuImages ? photoFor(item, c.name) : null;
              return (
                <li key={item.id} className={`group flex overflow-hidden rounded-card bg-card transition-transform duration-300 ${sold ? "opacity-60" : "motion-safe:hover:-translate-y-0.5"}`}>
                  {photo && (
                    <div className="relative w-28 shrink-0 overflow-hidden bg-cream-2 sm:w-32">
                      <Image src={photo} alt="" fill sizes="192px" className="object-cover" />
                    </div>
                  )}
                  <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex-1 p-5 pb-3">
                    <h3 className="font-display text-xl font-extrabold leading-snug tracking-tight">{item.name}</h3>
                    {item.nameAr && <p lang="ar" className="text-sm text-muted">{item.nameAr}</p>}
                    {item.description && <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted">{item.description}</p>}
                    {(sizes.length > 1 || meal) && (
                      <p className="mt-2 text-sm text-muted">{[sizes.length > 1 && sizes.map((v) => v.name).join(" · "), meal && "Meal option"].filter(Boolean).join(" · ")}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-3 px-5 pb-4">
                    <span className="tabular whitespace-nowrap font-semibold">
                      {sold ? <span className="text-wine">Sold out today</span> : <>{from && <span className="me-1.5 text-sm font-normal text-muted">from</span>}{formatJOD(price)}</>}
                    </span>
                    {!sold && canOrder(branch) && <AddButton item={item} onChoose={choose} />}
                  </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      </div>
      {sheet}
    </div>
  );
}
