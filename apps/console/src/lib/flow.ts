import type { LngLat } from "./geo";

const DASH = 3;
const GAP = 4;
const STEPS = (DASH + GAP) * 2;

export const FLOW_STEP_MS = 60;

/** The dash pattern of frame `step`: the same dash and gap, moved half a unit along the line each frame. */
export function flowDash(step: number): number[] {
  const moved = (((step % STEPS) + STEPS) % STEPS) / 2;
  return moved <= DASH ? [moved, GAP, DASH - moved] : [0, moved - DASH, DASH, DASH + GAP - moved];
}

type Point = { lat: number; lon: number };

/** Where the moving line runs: the planned journey, or else straight from the truck to the destination. */
export function flowLine(planned: LngLat[], position: Point | null | undefined, destination: Point | null | undefined): LngLat[] {
  if (planned.length >= 2) return planned;
  if (!position || !destination) return [];
  return [[position.lon, position.lat], [destination.lon, destination.lat]];
}
