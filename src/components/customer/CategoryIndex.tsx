"use client";

import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { shotSrc, type ShotSlug } from "./showcase";

export interface CategoryCard {
  id: string;
  name: string;
  count: number;
  blurb: string;
  shot: ShotSlug | null;
}

/**
 * Editorial index of menu sections. Hover or focus a row and the preview panel swaps to that section;
 * drink sections show a house shot, kitchen sections the identity's line-art on espresso.
 */
export function CategoryIndex({ cards }: { cards: CategoryCard[] }) {
  const [active, setActive] = useState(0);
  const a = cards[active];

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_0.8fr] lg:gap-16">
      <ul className="border-t border-cream/15">
        {cards.map((c, i) => (
          <li key={c.id} data-r className="border-b border-cream/15">
            <Link
              href={`/menu?category=${c.id}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              aria-describedby={`cat-blurb-${c.id}`}
              className="group grid min-h-20 grid-cols-[2.5rem_1fr_auto] items-center gap-4 py-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream md:min-h-24"
            >
              <span className="tabular text-sm text-sand">{String(i + 1).padStart(2, "0")}</span>
              <span>
                <span className={`block font-display text-3xl font-medium tracking-tight transition-[color,transform] duration-300 md:text-4xl ${i === active ? "text-cream motion-safe:translate-x-2" : "text-cream/55"}`}>{c.name}</span>
                <span id={`cat-blurb-${c.id}`} className="mt-1 block text-sm text-cream/55 lg:sr-only">{c.blurb}</span>
              </span>
              <span className="flex items-center gap-3 text-sm text-cream/60">
                <span className="tabular hidden sm:inline">{c.count} items</span>
                <ArrowUpRight className={`size-5 transition-transform duration-300 ${i === active ? "text-cream motion-safe:-translate-y-0.5 motion-safe:translate-x-0.5" : ""}`} />
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div aria-hidden className="relative hidden self-start lg:sticky lg:top-28 lg:block">
        <div className="relative aspect-[4/5] overflow-hidden rounded-card bg-espresso">
          {cards.map((c, i) => (
            <div key={c.id} className={`absolute inset-0 transition-opacity duration-500 ${i === active ? "opacity-100" : "opacity-0"}`}>
              {c.shot ? (
                <Image src={shotSrc(c.shot)} alt="" fill sizes="40vw" className="object-cover" />
              ) : (
                <>
                  <div className="doodles-light absolute inset-0 opacity-[0.16]" />
                  <div className="absolute inset-0 bg-gradient-to-t from-espresso-2 via-espresso/40 to-transparent" />
                  <Image src="/images/brand/logo-mark-light.png" alt="" width={400} height={412} className="absolute top-1/2 left-1/2 w-28 -translate-x-1/2 -translate-y-1/2 opacity-90" />
                </>
              )}
            </div>
          ))}
        </div>
        {a && (
          <div className="mt-5">
            <p className="font-display text-3xl font-medium text-cream">{a.name}</p>
            <p className="mt-1 text-cream/65">{a.blurb}</p>
          </div>
        )}
      </div>
    </div>
  );
}
