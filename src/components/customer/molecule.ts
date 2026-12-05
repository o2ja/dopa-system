/**
 * Dopamine (C8H11NO2), heavy atoms only: the catechol ring, its two OH oxygens and the ethylamine chain.
 * Flat skeletal coordinates (bond ≈ 1.4), a little depth on the chain so it reads as 3D when it turns.
 * Shared by the WebGL scene and its SVG fallback so both draw the same molecule.
 */
type El = "C" | "O" | "N";
const RAW: [El, number, number, number][] = [
  ["C", 0, 1.4, 0], ["C", 1.212, 0.7, 0], ["C", 1.212, -0.7, 0], ["C", 0, -1.4, 0], ["C", -1.212, -0.7, 0], ["C", -1.212, 0.7, 0],
  ["C", 0, 2.9, 0.15], ["C", 1.3, 3.65, 0.55], ["N", 2.6, 2.9, 0.3],
  ["O", 2.424, -1.4, 0], ["O", 0, -2.8, 0],
];
const CX = 0.7, CY = 0.42; // centre of the bounding box

export const ATOMS = RAW.map(([el, x, y, z]) => ({ el, x: x - CX, y: y - CY, z }));

/** Pairs of atom indices; the ring alternates single and double bonds. */
export const BONDS: [number, number, boolean][] = [
  [0, 1, true], [1, 2, false], [2, 3, true], [3, 4, false], [4, 5, true], [5, 0, false],
  [0, 6, false], [6, 7, false], [7, 8, false], [2, 9, false], [3, 10, false],
];
