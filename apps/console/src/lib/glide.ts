import type { LngLat } from "./geo";

const WOBBLE_DEG = 0.00005; // about 5 m of longitude: less than this is GPS noise, not a turn

/** Where the truck is drawn `t` (0..1) of the way from one fix to the next; it slows as it arrives. */
export function glide(from: LngLat, to: LngLat, t: number): LngLat {
  if (t <= 0) return from;
  if (t >= 1) return to;
  const k = 1 - (1 - t) ** 3;
  return [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k];
}

/** The side-on truck points west when it moves west; it keeps its direction when it barely moves sideways. */
export function facesLeft(from: LngLat, to: LngLat, was: boolean): boolean {
  const dx = to[0] - from[0];
  return Math.abs(dx) < WOBBLE_DEG ? was : dx < 0;
}

/** The travelled line while the truck glides: it stops at the truck instead of running ahead of it. */
export function trail(line: LngLat[], to: LngLat, at: LngLat): LngLat[] {
  const end = line[line.length - 1];
  if (!end || end[0] !== to[0] || end[1] !== to[1]) return line;
  return [...line.slice(0, -1), at];
}
