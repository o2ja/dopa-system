"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { gsap, useGSAP } from "./motion";
import { isCutout } from "./showcase";

export interface CategoryCard {
  id: string;
  name: string;
  count: number;
  blurb: string;
  picture: string | null;
}

/**
 * The menu as a poster on a navy field: one section per line, set huge, its count and line at the right.
 * On a mouse, the section's dish follows the pointer while you are on its line.
 */
export function CategoryIndex({ cards }: { cards: CategoryCard[] }) {
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<number | null>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference) and (pointer: fine)", () => {
        const float = root.current!.querySelector<HTMLElement>("[data-float]")!;
        const x = gsap.quickTo(float, "x", { duration: 0.55, ease: "power3.out" });
        const y = gsap.quickTo(float, "y", { duration: 0.55, ease: "power3.out" });
        const move = (e: PointerEvent) => {
          const r = root.current!.getBoundingClientRect();
          x(e.clientX - r.left);
          y(e.clientY - r.top);
        };
        root.current!.addEventListener("pointermove", move);
        return () => root.current?.removeEventListener("pointermove", move);
      });
    },
    { scope: root },
  );

  const pic = active !== null ? cards[active]?.picture : null;

  return (
    <div ref={root} className="relative" onPointerLeave={() => setActive(null)}>
      <ul>
        {cards.map((c, i) => (
          <li key={c.id} data-r>
            <Link
              href={`/menu?category=${c.id}`}
              onPointerEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              className="group grid items-baseline gap-x-8 gap-y-1 py-1 outline-none md:grid-cols-[1fr_minmax(14rem,22rem)]"
            >
              <span className={`font-display text-[clamp(2.75rem,0.6rem+8.6vw,8.25rem)] leading-[0.95] font-extrabold tracking-[-0.05em] lowercase transition-[color,transform] duration-300 group-focus-visible:underline motion-safe:group-hover:translate-x-3 ${active === i ? "text-stone" : "text-cream"}`}>
                {c.name}
              </span>
              <span className="pb-2 text-base text-cream/75 md:text-right">
                <span className="tabular font-semibold text-cream">{c.count} items</span> · {c.blurb}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div aria-hidden data-float className="pointer-events-none absolute top-0 left-0 z-10 hidden md:block">
        <div className={`-translate-x-1/2 -translate-y-1/2 transition-[opacity,scale] duration-300 ${pic ? "scale-100 opacity-100" : "invisible scale-75 opacity-0"}`}>
          {cards.map((c, i) => c.picture && (
            <div key={c.id} className={`absolute top-0 left-0 size-60 -translate-x-1/2 -translate-y-1/2 transition-opacity duration-300 ${active === i ? "opacity-100" : "opacity-0"}`}>
              <Image
                src={c.picture}
                alt=""
                fill
                sizes="240px"
                className={isCutout(c.picture) ? "object-contain drop-shadow-[0_24px_28px_rgb(5_10_20/0.45)]" : "rounded-full object-cover"}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
