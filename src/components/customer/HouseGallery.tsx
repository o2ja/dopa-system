"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import Image from "next/image";
import { useRef } from "react";
import { prefersReduced } from "./motion";
import { SHOTS, shotSrc } from "./showcase";

/** Swipeable strip of the branded house shots, with arrow buttons for mouse users. */
export function HouseGallery() {
  const strip = useRef<HTMLUListElement>(null);
  const nudge = (dir: 1 | -1) => {
    const el = strip.current;
    if (!el) return;
    const card = el.querySelector("li")?.clientWidth ?? 320;
    el.scrollBy({ left: dir * (card + 20), behavior: prefersReduced() ? "auto" : "smooth" });
  };
  const arrow = "grid size-12 place-items-center rounded-full border border-espresso/20 transition-[background-color,border-color,transform] hover:border-espresso hover:bg-cream-2 active:scale-95 focus-visible:outline-2 focus-visible:outline-espresso";

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
        <div data-r>
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-gold">The house series</p>
          <h2 id="gallery-h" className="max-w-xl font-display text-4xl font-medium leading-[1.05] tracking-[-0.025em] md:text-5xl">Poured at the corner, shot on our paper.</h2>
        </div>
        <div data-r className="flex gap-2">
          <button type="button" className={arrow} onClick={() => nudge(-1)} aria-label="Previous photos"><ArrowLeft className="size-5" /></button>
          <button type="button" className={arrow} onClick={() => nudge(1)} aria-label="Next photos"><ArrowRight className="size-5" /></button>
        </div>
      </div>
      <ul ref={strip} tabIndex={0} aria-label="House series photos" className="no-bar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-5 overflow-x-auto px-4 pb-2 focus-visible:outline-2 focus-visible:outline-espresso md:-mx-8 md:scroll-px-8 md:px-8">
        {SHOTS.map((s, i) => (
          <li key={s.slug} data-r className="w-[78%] shrink-0 snap-start sm:w-[46%] lg:w-[31%]">
            <figure className="group">
              <div className="overflow-hidden rounded-card bg-cream-2">
                <Image
                  src={shotSrc(s.slug)}
                  alt={`${s.title} in a Dopa cup`}
                  width={1200}
                  height={1500}
                  sizes="(min-width: 1024px) 31vw, (min-width: 640px) 46vw, 78vw"
                  className="h-auto w-full transition-transform duration-700 ease-out motion-safe:group-hover:scale-[1.03]"
                />
              </div>
              <figcaption className="mt-3 flex items-baseline justify-between gap-4">
                <span className="text-sm text-muted">{s.note}</span>
                <span className="tabular shrink-0 text-sm text-gold">No. {String(i + 1).padStart(2, "0")}</span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </div>
  );
}
