"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";

const DotFieldScene = dynamic(() => import("./DotFieldScene"), { ssr: false });

const FLAT_DOTS = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='22' height='22'%3E%3Ccircle cx='11' cy='11' r='1.3' fill='%231b2a4a'/%3E%3C/svg%3E")`;

/**
 * The hero's whole background: a field of navy dots that swells toward the pointer.
 * A flat CSS dot pattern shows first and stays where WebGL2 is missing; the 3D field fades in over it,
 * mounts only near the viewport and pauses off screen. The field is faded behind the text so type stays crisp.
 */
export function HeroDots() {
  const box = useRef<HTMLDivElement>(null);
  const [mount, setMount] = useState(false);
  const [active, setActive] = useState(false);
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);

  useEffect(() => {
    if (!document.createElement("canvas").getContext("webgl2")) return;
    const io = new IntersectionObserver(([e]) => {
      setActive(e.isIntersecting);
      if (e.isIntersecting) setMount(true);
    }, { rootMargin: "200px" });
    io.observe(box.current!);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={box}
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 [mask-image:linear-gradient(to_bottom,rgb(0_0_0/0.3),#000_75%)] lg:[mask-image:linear-gradient(to_right,rgb(0_0_0/0.28)_15%,#000_60%)]"
    >
      <div className={`absolute inset-0 transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-40"}`} style={{ backgroundImage: FLAT_DOTS }} />
      {mount && (
        <div className={`absolute inset-0 transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`}>
          <DotFieldScene active={active} onReady={onReady} />
        </div>
      )}
    </div>
  );
}
