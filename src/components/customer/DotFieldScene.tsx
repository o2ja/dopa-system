"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

// A flat sheet of dots facing the camera. Each dot rides a slow swell; near the pointer the sheet lifts toward you,
// so the dots there grow and darken. All of it runs in the vertex shader: one draw call, no per-frame allocation.
const W = 26, H = 16, STEP = 0.36;

const vertex = /* glsl */ `
  uniform float uTime, uSize, uLift;
  uniform vec2 uPointer;
  varying float vNear;
  void main() {
    vec3 p = position;
    float d = distance(p.xy, uPointer);
    vNear = exp(-d * d * 0.45) * uLift;
    p.z = sin(p.x * 0.55 + uTime * 0.5) * 0.22 + cos(p.y * 0.7 + uTime * 0.35) * 0.22 + vNear * 1.6;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = uSize * (1.0 + vNear * 0.9) * (10.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  varying float vNear;
  void main() {
    if (length(gl_PointCoord - 0.5) > 0.5) discard;
    vec3 navy = mix(vec3(0.106, 0.165, 0.290), vec3(0.059, 0.102, 0.180), vNear); // #1b2a4a -> #0f1a2e
    gl_FragColor = vec4(navy, 0.42 + vNear * 0.5);
  }
`;

function Field({ still }: { still: boolean }) {
  const points = useRef<THREE.Points>(null);
  const material = useRef<THREE.ShaderMaterial>(null);
  const pointer = useRef({ x: 0, y: 0, in: false });
  const { gl, viewport } = useThree();

  const geometry = useMemo(() => {
    const pos: number[] = [];
    for (let x = -W / 2; x <= W / 2; x += STEP) for (let y = -H / 2; y <= H / 2; y += STEP) pos.push(x, y, 0);
    return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  }, []);

  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uSize: { value: 3.4 * gl.getPixelRatio() }, uLift: { value: 0 }, uPointer: { value: new THREE.Vector2(99, 99) } }),
    [gl],
  );

  // The canvas sits under the hero's text and buttons, so read the pointer from the window, in canvas coordinates.
  useEffect(() => {
    if (still) return;
    const el = gl.domElement;
    const on = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      pointer.current.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.current.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      pointer.current.in = e.clientY >= r.top && e.clientY <= r.bottom;
    };
    window.addEventListener("pointermove", on, { passive: true });
    return () => window.removeEventListener("pointermove", on);
  }, [gl, still]);

  useFrame((state, delta) => {
    const g = points.current, m = material.current, p = pointer.current;
    if (!g || !m) return;
    const u = m.uniforms;
    u.uTime.value = state.clock.elapsedTime;
    const tx = (p.x * viewport.width) / 2, ty = (p.y * viewport.height) / 2;
    // eased toward the pointer so the swell glides rather than snaps
    u.uPointer.value.x = THREE.MathUtils.damp(u.uPointer.value.x, tx, 4, delta);
    u.uPointer.value.y = THREE.MathUtils.damp(u.uPointer.value.y, ty, 4, delta);
    u.uLift.value = THREE.MathUtils.damp(u.uLift.value, p.in ? 1 : 0, 3, delta);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, -0.12 - p.y * 0.08, 2, delta);
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, p.x * 0.1, 2, delta);
  });

  return (
    <points ref={points} geometry={geometry} rotation={[-0.12, 0, 0]}>
      <shaderMaterial ref={material} vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms} transparent depthWrite={false} />
    </points>
  );
}

/** The hero's dot field. `active` pauses the loop when the hero is off screen; reduced motion renders one still frame. */
export default function DotFieldScene({ active, onReady }: { active: boolean; onReady: () => void }) {
  // client-only module (loaded with ssr: false), so matchMedia is safe here
  const [still] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  return (
    <Canvas
      frameloop={still ? "demand" : active ? "always" : "never"}
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 10], fov: 50 }}
      gl={{ antialias: false, alpha: true, powerPreference: "low-power" }}
      onCreated={onReady}
      style={{ pointerEvents: "none" }}
      aria-hidden
    >
      <Field still={still} />
    </Canvas>
  );
}
