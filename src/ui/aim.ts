// Which side of a tile the pointer is near. Lets the player choose the side they attack an enemy from.

/** How far from the centre (as a share of the tile, 0–0.5) the pointer must be to count as pointing at a side. */
export const EDGE = 0.2;

/**
 * The side of a tile the pointer is nearest to, as a direction: [-1, 0] left, [1, 0] right, [0, -1] top, [0, 1] bottom.
 * `fx` and `fy` are the pointer's position inside the tile, from 0 to 1. Returns null in the middle of the tile.
 */
export function sideAt(fx: number, fy: number): [number, number] | null {
  const ox = fx - 0.5, oy = fy - 0.5;
  if (Math.max(Math.abs(ox), Math.abs(oy)) <= EDGE) return null;
  return Math.abs(ox) >= Math.abs(oy) ? [Math.sign(ox), 0] : [0, Math.sign(oy)];
}
