"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { ATOMS, BONDS } from "./molecule";

const MoleculeScene = dynamic(() => import("./MoleculeScene"), { ssr: false });

/** Flat drawing of the same molecule: shown until WebGL is ready, and kept where WebGL is unavailable. */
function MoleculeDrawing({ className }: { className: string }) {
  return (
    <svg viewBox="-5 -5 10 10" className={className} aria-hidden>
      <g transform="scale(1,-1)" stroke="#b9ab97" strokeWidth="0.16" strokeLinecap="round">
        {BONDS.map(([a, b], i) => (
          <line key={i} x1={ATOMS[a].x} y1={ATOMS[a].y} x2={ATOMS[b].x} y2={ATOMS[b].y} />
        ))}
        {ATOMS.map((a, i) => (
          <circle key={i} cx={a.x} cy={a.y} r={a.el === "C" ? 0.36 : 0.4} fill={a.el === "C" ? "#f6f0e7" : "#c9a66b"} stroke="none" />
        ))}
      </g>
    </svg>
  );
}

/**
 * Hero picture: dopamine, the molecule in the Dopa cup, turning slowly on a navy panel.
 * Its own column, never under the text. Mounts WebGL only when near the viewport, pauses off screen, holds still under reduced motion.
 */
export function HeroMolecule() {
  const panel = useRef<HTMLDivElement>(null);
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
    io.observe(panel.current!);
    return () => io.disconnect();
  }, []);

  return (
    <figure className="w-full">
      <div ref={panel} className="relative aspect-[4/5] w-full overflow-hidden bg-navy md:aspect-[5/4] lg:aspect-[4/5]">
        <MoleculeDrawing className={`absolute inset-[12%] transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`} />
        {mount && (
          <div className={`absolute inset-0 transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`}>
            <MoleculeScene active={active} onReady={onReady} />
          </div>
        )}
      </div>
      <figcaption className="mt-3 flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm text-espresso-2/80">
        <span>Dopamine, C<sub>8</sub>H<sub>11</sub>NO<sub>2</sub></span>
        <span>The molecule in our cup, and in our name.</span>
      </figcaption>
    </figure>
  );
}
