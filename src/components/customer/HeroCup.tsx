"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

const CupScene = dynamic(() => import("./CupScene"), { ssr: false });

/**
 * The house cup in 3D on a stone panel: turns slowly, leans a little toward the pointer, can be dragged.
 * Until WebGL is ready (or where it is unavailable) the panel shows the logo mark instead.
 */
export function HeroCup() {
  const panel = useRef<HTMLDivElement>(null);
  const [mount, setMount] = useState(false);
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);

  useEffect(() => {
    if (!document.createElement("canvas").getContext("webgl2")) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setMount(true), io.disconnect()), { rootMargin: "200px" });
    io.observe(panel.current!);
    return () => io.disconnect();
  }, []);

  return (
    <figure className="w-full">
      <div ref={panel} className="relative aspect-[4/5] w-full overflow-hidden bg-cream-2 md:aspect-square lg:aspect-[4/5]">
        <Image
          src="/images/brand/logo-mark-dark.png"
          alt=""
          width={400}
          height={412}
          priority
          className={`absolute top-1/2 left-1/2 w-28 -translate-x-1/2 -translate-y-1/2 transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-60"}`}
        />
        {mount && (
          <div className={`absolute inset-0 transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`}>
            <CupScene onReady={onReady} />
          </div>
        )}
        <span className="absolute bottom-0 left-0 bg-navy px-4 py-2 text-sm font-semibold text-cream">The house cup</span>
      </div>
      <figcaption className="mt-3 flex justify-between gap-4 text-sm text-espresso/75">
        <span>Drag to turn it.</span>
        <span>Every drink, to go or to stay.</span>
      </figcaption>
    </figure>
  );
}
