"use client";

import { useEffect, useRef, useState } from "react";
import { SECTIONS, type CategoryDTO, type Section } from "./types";

export const MENU_LIST_ID = "menu-list"; // put on the element wrapping the item list

/**
 * One category at a time instead of one endless scroll: station tabs (All / Drinks / Food / Pizza & Manakeesh)
 * over scrollable category pills. The chosen station is mirrored in ?section= so the counter QR links and shares match.
 */
export function useMenuNav(categories: CategoryDTO[], initialSection: Section = "all", initialCategory?: string) {
  const [section, setSection] = useState<Section>(initialSection);
  const pills = categories.filter((c) => section === "all" || c.station === section);
  const [catId, setCatId] = useState(initialCategory);
  const active = pills.find((c) => c.id === catId) ?? pills[0];
  const sections = SECTIONS.filter((s) => s.id === "all" || categories.some((c) => c.station === s.id));

  // Content above the list (notices, hero) stays put; only jump back when the reader has scrolled past the list start.
  const toListTop = () => {
    const el = document.getElementById(MENU_LIST_ID);
    if (el && el.getBoundingClientRect().top < 220) el.scrollIntoView({ block: "start" });
  };

  const pickSection = (s: Section) => {
    setSection(s);
    setCatId(undefined);
    const url = new URL(location.href);
    if (s === "all") url.searchParams.delete("section");
    else url.searchParams.set("section", s);
    history.replaceState(history.state, "", url);
    toListTop();
  };
  const pickCategory = (id: string) => {
    setCatId(id);
    toListTop();
  };

  return { section, sections, pills, active, pickSection, pickCategory };
}

export function MenuNav({ nav, className = "" }: { nav: ReturnType<typeof useMenuNav>; className?: string }) {
  const strip = useRef<HTMLDivElement>(null);
  const activeId = nav.active?.id;
  useEffect(() => {
    strip.current?.querySelector(`[data-pill="${activeId}"]`)?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [activeId]);

  return (
    <div className={className}>
      {nav.sections.length > 2 && (
        <div role="tablist" aria-label="Menu sections" className="flex gap-1 rounded-full bg-cream-2 p-1 sm:inline-flex">
          {nav.sections.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={nav.section === s.id}
              onClick={() => nav.pickSection(s.id)}
              className="min-h-11 flex-1 rounded-full px-2 text-sm font-semibold leading-tight text-ink-2 transition-colors hover:text-ink aria-selected:bg-navy aria-selected:text-cream sm:flex-none sm:px-5"
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
      <div ref={strip} role="tablist" aria-label="Menu categories" className="scroll-thin -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0">
        {nav.pills.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            data-pill={c.id}
            aria-selected={c.id === activeId}
            onClick={() => nav.pickCategory(c.id)}
            className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-line px-4 text-sm font-medium text-ink-2 transition-colors hover:border-ink/40 aria-selected:border-ink aria-selected:bg-ink aria-selected:text-paper"
          >
            {c.name}
            {c.nameAr && <span lang="ar" className="text-xs font-normal opacity-70">{c.nameAr}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
