import type { Fix } from "./buffer";

export type Outcome =
  | { kind: "sent" }
  | { kind: "wait"; ms: number }
  | { kind: "stop"; reason: "expired" | "finished" };

const BASE_MS = 5_000;
const MAX_MS = 60_000;

/** What to do after a send attempt; status 0 means the request never reached the server. */
export function afterSend(status: number, retryAfter: string | null, failures: number): Outcome {
  if (status === 202) return { kind: "sent" };
  if (status === 410) return { kind: "stop", reason: "finished" };
  if (status === 401 || status === 403 || status === 404) return { kind: "stop", reason: "expired" };
  const told = Number(retryAfter);
  if ((status === 429 || status === 503) && told > 0) return { kind: "wait", ms: told * 1000 };
  return { kind: "wait", ms: Math.min(MAX_MS, BASE_MS * 2 ** Math.max(0, failures)) };
}

const MIN_GAP_MS = 10_000;
const MIN_MOVE_M = 25;

/** Keep a fix when time or distance says it adds something; a parked truck sends one fix per 10 s, not per GPS tick. */
export function worthKeeping(prev: Fix | undefined, next: Fix): boolean {
  if (!prev) return true;
  const gap = Date.parse(next.at) - Date.parse(prev.at);
  return gap >= MIN_GAP_MS || distanceM(prev, next) >= MIN_MOVE_M;
}

export function distanceM(a: Pick<Fix, "lat" | "lon">, b: Pick<Fix, "lat" | "lon">): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}
