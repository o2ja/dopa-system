"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { ATOMS, BONDS } from "./molecule";

const COLOR = { C: "#f6f0e7", O: "#c9a66b", N: "#c9a66b", bond: "#b9ab97" } as const;
const RADIUS = { C: 0.36, O: 0.4, N: 0.4 } as const;

function Molecule({ still }: { still: boolean }) {
  const group = useRef<THREE.Group>(null);

  // One sphere and one cylinder geometry, shared by every atom and bond (R3F disposes them on unmount).
  const sphere = useMemo(() => new THREE.SphereGeometry(1, 48, 32), []);
  const stick = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 20), []);
  const sticks = useMemo(() => {
    const up = new THREE.Vector3(0, 1, 0);
    return BONDS.flatMap(([a, b, double]) => {
      const p = new THREE.Vector3(ATOMS[a].x, ATOMS[a].y, ATOMS[a].z);
      const q = new THREE.Vector3(ATOMS[b].x, ATOMS[b].y, ATOMS[b].z);
      const dir = q.clone().sub(p);
      const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());
      const mid = p.clone().add(q).multiplyScalar(0.5);
      // a double bond is two thinner sticks, offset in the ring's plane
      const side = new THREE.Vector3(-dir.y, dir.x, 0).normalize().multiplyScalar(0.13);
      const offsets = double ? [side, side.clone().negate()] : [new THREE.Vector3()];
      return offsets.map((o) => ({ pos: mid.clone().add(o), quat, len: dir.length(), r: double ? 0.06 : 0.085 }));
    });
  }, []);

  useFrame((state, delta) => {
    const g = group.current;
    if (!g || still) return;
    g.rotation.y += delta * 0.22;
    // lean a little toward the pointer, eased so it never snaps
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, -state.pointer.y * 0.25, 3, delta);
    g.position.y = Math.sin(state.clock.elapsedTime * 0.6) * 0.06;
  });

  return (
    <group ref={group} rotation={[0, still ? 0.5 : 0, 0]}>
      {ATOMS.map((a, i) => (
        <mesh key={i} geometry={sphere} position={[a.x, a.y, a.z]} scale={RADIUS[a.el]}>
          <meshStandardMaterial color={COLOR[a.el]} roughness={0.38} />
        </mesh>
      ))}
      {sticks.map((s, i) => (
        <mesh key={i} geometry={stick} position={s.pos} quaternion={s.quat} scale={[s.r, s.len, s.r]}>
          <meshStandardMaterial color={COLOR.bond} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

/** The dopamine molecule turning slowly on the navy panel. `active` pauses the loop when the panel is off screen. */
export default function MoleculeScene({ active, onReady }: { active: boolean; onReady: () => void }) {
  // client-only module (loaded with ssr: false), so matchMedia is safe here
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  return (
    <Canvas
      frameloop={still ? "demand" : active ? "always" : "never"}
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 13.5], fov: 38 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={onReady}
      style={{ touchAction: "pan-y" }}
      aria-hidden
    >
      <ambientLight intensity={0.7} color="#fff4e6" />
      <directionalLight position={[4, 5, 6]} intensity={1.8} color="#fff1dc" />
      <directionalLight position={[-5, -2, -4]} intensity={0.9} color="#7f97c4" />
      <Molecule still={still} />
    </Canvas>
  );
}
