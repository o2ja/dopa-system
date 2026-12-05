"use client";

import Image from "next/image";
import { useRef } from "react";
import { gsap, MOTION_OK, useGSAP } from "./motion";

/**
 * Hero drink: a clean cut-out that floats over a soft ground shadow (CSS loop, the shadow tightens as the cup rises)
 * and leans a few degrees toward the cursor. It stays inside its own column; reduced motion holds it still.
 */
export function HeroDrink() {
  const root = useRef<HTMLDivElement>(null);
  const tilt = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(`${MOTION_OK} and (pointer: fine)`, () => {
        const x = gsap.quickTo(root.current, "x", { duration: 1.1, ease: "power3.out" });
        const r = gsap.quickTo(tilt.current, "rotation", { duration: 1.1, ease: "power3.out" });
        const lean = (nx: number) => { x(nx * 14); r(nx * 3); }; // px and degrees at the screen edge
        const move = (e: PointerEvent) => lean(Math.max(-1, Math.min(1, (e.clientX / window.innerWidth) * 2 - 1)));
        const leave = () => lean(0);
        window.addEventListener("pointermove", move, { passive: true });
        document.documentElement.addEventListener("pointerleave", leave);
        return () => {
          window.removeEventListener("pointermove", move);
          document.documentElement.removeEventListener("pointerleave", leave);
        };
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className="relative mx-auto w-full max-w-[19rem] pb-10 sm:max-w-[22rem] lg:max-w-[25rem]">
      <div className="motion-safe:animate-[hero-float_6s_ease-in-out_infinite]">
        <div ref={tilt} className="origin-bottom">
          <Image
            src="/images/house/strawberry-mojito-cut.png"
            alt="Strawberry mojito over crushed ice, with fresh strawberries, mint and lime"
            width={903}
            height={1316}
            priority
            quality={90}
            sizes="(min-width: 1024px) 400px, (min-width: 640px) 352px, 304px"
            className="h-auto w-full drop-shadow-[0_18px_22px_rgb(34_19_11/0.16)]"
          />
        </div>
      </div>
      <div aria-hidden className="absolute bottom-2 left-1/2 h-5 w-2/3 -translate-x-1/2 rounded-[50%] bg-espresso/25 blur-lg motion-safe:animate-[hero-shadow_6s_ease-in-out_infinite]" />
    </div>
  );
}
