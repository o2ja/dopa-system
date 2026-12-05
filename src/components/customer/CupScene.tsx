"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

const C = { cream: "#f8f2e8", stone: "#e2d3bb", espresso: "#4a2816", deep: "#2e1a0f", navy: "#13203a", navy2: "#1b2a4a" };

// Cup proportions (world units): a 12 oz takeaway cup.
const H = 2.4, R_TOP = 0.95, R_BOT = 0.68;

/** Paper wrap: cream cup, navy sleeve with the wordmark, the logo mark above it. Drawn once on a canvas. */
function useWrap() {
  const [tex, setTex] = useState<THREE.CanvasTexture | null>(null);
  useEffect(() => {
    const W = 2048, Hh = 1024;
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = Hh;
    const g = cv.getContext("2d")!;
    const draw = (mark?: HTMLImageElement, word?: HTMLImageElement) => {
      g.fillStyle = C.cream; g.fillRect(0, 0, W, Hh);
      // sleeve band, lower middle of the cup
      const top = Hh * 0.4, bot = Hh * 0.78;
      g.fillStyle = C.navy; g.fillRect(0, top, W, bot - top);
      g.fillStyle = C.stone; g.fillRect(0, top - 10, W, 10); g.fillRect(0, bot, W, 10);
      // two prints around the cup so the brand shows from the front and the back
      for (const cx of [W * 0.25, W * 0.75]) {
        if (word) { const w = 460, h = (w * word.height) / word.width; g.drawImage(word, cx - w / 2, (top + bot) / 2 - h / 2, w, h); }
        if (mark) { const h = 250, w = (h * mark.width) / mark.height; g.drawImage(mark, cx - w / 2, top - h - 40, w, h); }
      }
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      setTex(t);
    };
    draw();
    const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
    Promise.all([load("/images/brand/logo-mark-dark.png"), load("/images/brand/wordmark-light.png")]).then(([m, w]) => draw(m, w)).catch(() => {});
  }, []);
  return tex;
}

function Cup() {
  const wrap = useWrap();
  const lid = useMemo(() => {
    // lid profile: rim, a raised ring, then the dome with the sip well
    const p = [[0, 0.36], [0.42, 0.36], [0.6, 0.3], [0.86, 0.26], [0.98, 0.2], [1.02, 0.1], [1.0, 0]].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(p, 96);
  }, []);
  return (
    <group>
      <mesh castShadow>
        <cylinderGeometry args={[R_TOP, R_BOT, H, 96, 1, true]} />
        <meshStandardMaterial map={wrap ?? undefined} color={wrap ? "#ffffff" : C.cream} roughness={0.62} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -H / 2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[R_BOT, 64]} />
        <meshStandardMaterial color={C.stone} roughness={0.7} />
      </mesh>
      <mesh position={[0, H / 2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[R_TOP, 0.035, 16, 96]} />
        <meshStandardMaterial color={C.cream} roughness={0.5} />
      </mesh>
      <mesh geometry={lid} position={[0, H / 2 - 0.02, 0]}>
        <meshStandardMaterial color="#6b3d22" roughness={0.42} />
      </mesh>
      <mesh position={[0.5, H / 2 + 0.29, 0]} rotation={[0, 0, -0.18]}>
        <capsuleGeometry args={[0.05, 0.16, 6, 16]} />
        <meshStandardMaterial color={C.deep} roughness={0.5} />
      </mesh>
    </group>
  );
}

// Dopamine: a benzene ring with two OH groups (3,4) and an ethylamine tail (1), like the molecule in the logo.
const ATOMS: [number, number, number, "c" | "o" | "n"][] = [
  ...Array.from({ length: 6 }, (_, i) => { const a = (i * Math.PI) / 3 + Math.PI / 6; return [Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0, "c"] as [number, number, number, "c"]; }),
  [0.0, 1.0, 0, "o"], [-0.87, 0.5, 0, "o"],
  [0.87, -0.5, 0.05, "c"], [1.3, -1.25, -0.05, "c"], [2.15, -1.25, 0.05, "n"],
];
const BONDS: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [1, 6], [2, 7], [5, 8], [8, 9], [9, 10]];
const ATOM_LOOK = { c: { r: 0.15, color: C.stone }, o: { r: 0.2, color: C.navy2 }, n: { r: 0.22, color: C.espresso } };

function Molecule(props: { position: [number, number, number]; scale: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((s, dt) => {
    if (!ref.current) return;
    ref.current.rotation.y += dt * 0.35;
    ref.current.rotation.z = Math.sin(s.clock.elapsedTime * 0.6) * 0.15;
    ref.current.position.y = props.position[1] + Math.sin(s.clock.elapsedTime * 0.9) * 0.08;
  });
  const bonds = useMemo(() => BONDS.map(([a, b]) => {
    const A = new THREE.Vector3(...ATOMS[a].slice(0, 3) as [number, number, number]);
    const B = new THREE.Vector3(...ATOMS[b].slice(0, 3) as [number, number, number]);
    const mid = A.clone().add(B).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    return { mid, q, len: A.distanceTo(B) };
  }), []);
  return (
    <group ref={ref} position={props.position} scale={props.scale}>
      {ATOMS.map(([x, y, z, k], i) => (
        <mesh key={i} position={[x, y, z]}>
          <sphereGeometry args={[ATOM_LOOK[k].r, 32, 32]} />
          <meshStandardMaterial color={ATOM_LOOK[k].color} roughness={0.3} />
        </mesh>
      ))}
      {bonds.map((b, i) => (
        <mesh key={i} position={b.mid} quaternion={b.q}>
          <cylinderGeometry args={[0.045, 0.045, b.len, 12]} />
          <meshStandardMaterial color={C.espresso} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

/** The cup turns slowly on its own, leans toward the pointer, and can be spun by dragging (inertia decays). */
function Rig({ still, onReady }: { still: boolean; onReady: () => void }) {
  const cup = useRef<THREE.Group>(null);
  const spin = useRef({ v: 0, drag: false, lastX: 0 });
  const { gl, invalidate } = useThree();

  useEffect(() => {
    onReady();
    const el = gl.domElement;
    const down = (e: PointerEvent) => { spin.current.drag = true; spin.current.lastX = e.clientX; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (!spin.current.drag || !cup.current) return;
      const dx = e.clientX - spin.current.lastX;
      spin.current.lastX = e.clientX;
      cup.current.rotation.y += dx * 0.012;
      spin.current.v = dx * 0.012;
      invalidate();
    };
    const up = () => { spin.current.drag = false; invalidate(); };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [gl, invalidate, onReady]);

  useFrame((s, dt) => {
    const g = cup.current;
    if (!g) return;
    const sp = spin.current;
    if (!sp.drag) {
      if (!still) g.rotation.y += sp.v + dt * 0.25;
      else g.rotation.y += sp.v;
      sp.v *= 0.94;
      if (still && Math.abs(sp.v) > 0.0005) invalidate();
    }
    if (!still) {
      // lean toward the pointer, eased
      g.rotation.x += (s.pointer.y * -0.18 - g.rotation.x) * 0.06;
      g.rotation.z += (s.pointer.x * -0.12 - g.rotation.z) * 0.06;
      g.position.y = Math.sin(s.clock.elapsedTime * 0.8) * 0.06;
    }
  });

  return (
    <>
      <group ref={cup} rotation={[0.08, -Math.PI / 2 + 0.35, 0]}>
        <Cup />
      </group>
      <Molecule position={[1.55, 0.95, 0.3]} scale={0.42} />
    </>
  );
}

export default function CupScene({ onReady }: { onReady: () => void }) {
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  return (
    <Canvas
      flat
      frameloop={still ? "demand" : "always"}
      dpr={[1, 1.75]}
      camera={{ position: [0, 0.5, 6.2], fov: 32 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      style={{ touchAction: "pan-y", cursor: "grab" }}
      aria-hidden
    >
      <ambientLight intensity={0.55} color="#fff4e6" />
      <hemisphereLight args={["#fff6ea", "#1b2a4a", 0.55]} />
      <directionalLight position={[3, 4, 5]} intensity={1.6} color="#fff1dc" />
      <directionalLight position={[-4, 1.5, -3]} intensity={1.1} color="#9fb4dc" />
      <group position={[-0.25, -0.15, 0]}>
        <Rig still={still} onReady={onReady} />
      </group>
    </Canvas>
  );
}
