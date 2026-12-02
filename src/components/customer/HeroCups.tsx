"use client";

import Image from "next/image";
import { useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "./motion";
import { shotSrc } from "./showcase";

const CUPS = [
  { slug: "iced-americano", cls: "left-[4%] bottom-[9%] w-[34%] z-10", depth: 14 },
  { slug: "matcha-cloud", cls: "right-[3%] bottom-[11%] w-[33%] z-10", depth: 18 },
  { slug: "iced-latte", cls: "left-[27%] bottom-[5%] w-[46%] z-20", depth: 8 },
] as const;

const RING = "DAILY DOSE · FRESHLY PULLED · MADE TO ORDER ·";

/** Hero still life: three branded cups on an espresso arch, drifting a little with the pointer. */
export function HeroCups() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(`${MOTION_OK} and (pointer: fine)`, () => {
        const cups = gsap.utils.toArray<HTMLElement>("[data-depth]");
        const movers = cups.map((el) => ({
          x: gsap.quickTo(el, "x", { duration: 0.9, ease: "power3.out" }),
          y: gsap.quickTo(el, "y", { duration: 0.9, ease: "power3.out" }),
          d: Number(el.dataset.depth),
        }));
        const onMove = (e: PointerEvent) => {
          const r = root.current!.getBoundingClientRect();
          const nx = (e.clientX - r.left) / r.width - 0.5;
          const ny = (e.clientY - r.top) / r.height - 0.5;
          movers.forEach((m) => { m.x(nx * m.d); m.y(ny * m.d * 0.6); });
        };
        window.addEventListener("pointermove", onMove);
        return () => window.removeEventListener("pointermove", onMove);
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} aria-hidden className="relative mx-auto aspect-[5/6] w-full max-w-[34rem]">
      <div className="absolute inset-x-[6%] top-[6%] bottom-0 overflow-hidden rounded-t-full bg-espresso">
        <div className="doodles-light absolute inset-0 opacity-[0.12]" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-espresso-2/70 to-transparent" />
      </div>
      <div className="absolute inset-x-0 bottom-0 h-[7%] rounded-[50%] bg-charcoal/25 blur-xl" />

      {CUPS.map((c) => (
        <div key={c.slug} data-depth={c.depth} className={`absolute ${c.cls}`}>
          <Image src={shotSrc(c.slug, true)} alt="" width={680} height={1000} priority sizes="(min-width: 1024px) 260px, 45vw" className="h-auto w-full drop-shadow-[0_24px_30px_rgba(31,26,23,0.35)]" />
        </div>
      ))}

      <div className="absolute top-[2%] right-[2%] z-30 grid size-28 place-items-center rounded-full bg-cream shadow-lift md:size-32">
        <svg viewBox="0 0 100 100" className="spin-slow absolute inset-0 size-full">
          <defs>
            <path id="ring" d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0" />
          </defs>
          <text className="fill-espresso text-[7.4px] font-semibold">
            <textPath href="#ring" textLength="236" lengthAdjust="spacing">{RING}</textPath>
          </text>
        </svg>
        <Image src="/images/brand/logo-mark-dark.png" alt="" width={400} height={412} className="w-10 md:w-11" />
      </div>
    </div>
  );
}
