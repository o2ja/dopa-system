"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

const CupScene = dynamic(() => import("./CupScene"), { ssr: false });

/**
 * The O of DOPA: the logo's cup until WebGL is ready, then a 3D Dopa cup you can spin.
 * WebGL only mounts once the slot is near the screen and the browser can do it; otherwise the mark stays.
 */
export function HeroCup() {
  const slot = useRef<HTMLSpanElement>(null);
  const [mount, setMount] = useState(false);
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);

  useEffect(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setMount(true), io.disconnect()), { rootMargin: "200px" });
    io.observe(slot.current!);
    return () => io.disconnect();
  }, []);

  return (
    <span ref={slot} className="relative inline-block h-[1.18em] w-[0.86em] shrink-0 self-end">
      <Image
        src="/images/brand/logo-mark-dark.png"
        alt=""
        width={400}
        height={412}
        priority
        className={`absolute bottom-[0.02em] left-1/2 h-auto w-[0.74em] -translate-x-1/2 transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`}
      />
      {mount && (
        <span className={`absolute -inset-x-[0.28em] -top-[0.1em] bottom-[-0.06em] transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`}>
          <CupScene onReady={onReady} />
        </span>
      )}
    </span>
  );
}
