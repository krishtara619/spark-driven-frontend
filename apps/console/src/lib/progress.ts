import type { Halt, Trip } from "./api";

const DASH = "–";
const DAY_MS = 86_400_000;

export function km(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return DASH;
  const rounded = Math.round(value * 10) / 10;
  return `${new Intl.NumberFormat("en-IN", { maximumFractionDigits: rounded < 10 ? 1 : 0 }).format(rounded)} km`;
}

export function duration(minutes: number | null | undefined): string {
  if (minutes == null || !Number.isFinite(minutes)) return DASH;
  const total = Math.max(0, Math.floor(minutes));
  const d = Math.floor(total / 1440);
  const h = Math.floor((total % 1440) / 60);
  const m = total % 60;
  if (d > 0) return h > 0 ? `${d} d ${h} h` : `${d} d`;
  if (h > 0) return m > 0 ? `${h} h ${m} min` : `${h} h`;
  return `${m} min`;
}

/** "today 15:45", "tomorrow 01:30", otherwise "15 Dec 09:30", in the viewer's zone unless one is given. */
export function etaText(iso: string | null | undefined, now = Date.now(), timeZone?: string): string {
  const at = iso ? Date.parse(iso) : Number.NaN;
  if (!Number.isFinite(at)) return DASH;
  const day = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const time = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at);
  const key = day.format(at);
  if (key === day.format(now)) return `today ${time}`;
  if (key === day.format(now + DAY_MS)) return `tomorrow ${time}`;
  return `${new Intl.DateTimeFormat("en-GB", { timeZone, day: "numeric", month: "short" }).format(at)} ${time}`;
}

type EtaInput = { status: string; hasDestination: boolean; lastAt: string | null | undefined; remainingKm: number | null | undefined; etaAt: string | null | undefined };

/** The ETA, or the one reason there is none. */
export function etaState(p: EtaInput): { eta: string | null; why: string | null } {
  const none = (why: string) => ({ eta: null, why });
  if (p.status !== "open") return none("Trip closed");
  if (!p.hasDestination) return none("No destination set");
  if (!p.lastAt) return none("No position yet");
  if (p.remainingKm === 0) return none("Arrived");
  if (!p.etaAt) return none("Position is stale");
  return { eta: p.etaAt, why: null };
}

export const haltPlace = (place: string | null | undefined): string =>
  place === "origin" ? "At origin" : place === "destination" ? "At destination" : "On the road";

/** How long a halt is known to have lasted. Once the position is stale an open halt is only
 * certain up to the last fix: after that the truck may have stood or driven on unseen. */
export function haltSpan(halt: Halt, lastAt: string | null | undefined, stale: boolean): { minutes: number; atLeast: boolean } {
  if (halt.ended_at != null || !stale || !lastAt) return { minutes: halt.minutes, atLeast: false };
  const seen = Math.floor((Date.parse(lastAt) - Date.parse(halt.started_at)) / 60_000);
  return { minutes: Math.max(0, seen), atLeast: true };
}

export const spanText = (span: { minutes: number; atLeast: boolean }): string =>
  `${span.atLeast ? "at least " : ""}${duration(span.minutes)}`;

export function haltShapes(halts: Halt[]) {
  return {
    type: "FeatureCollection" as const,
    features: halts.map((h) => ({
      type: "Feature" as const,
      properties: { open: h.ended_at == null },
      geometry: { type: "Point" as const, coordinates: [h.lon, h.lat] as [number, number] },
    })),
  };
}

/** Why the start or the end of a trip has no place to show. */
export function pointWhy(which: "start" | "end", status: string): string {
  if (status === "open") return which === "start" ? "No location yet" : "Trip is still open";
  return "Not recorded";
}

export function tripEnds(trip: Partial<Pick<Trip, "start_point" | "end_point">>) {
  const ends = [["start", trip.start_point], ["end", trip.end_point]] as const;
  return {
    type: "FeatureCollection" as const,
    features: ends.flatMap(([which, p]) =>
      p ? [{ type: "Feature" as const, properties: { which }, geometry: { type: "Point" as const, coordinates: [p.lon, p.lat] as [number, number] } }] : [],
    ),
  };
}

export const speedText = (kmh: number | null | undefined, stale: boolean): string =>
  kmh == null || stale ? DASH : kmh < 1 ? "Standing" : `${Math.round(kmh)} km/h`;

type VisitInput = { arrived: string | null | undefined; left: string | null | undefined; open: boolean; lastAt: string | null | undefined };

/** How long the truck was at a place. While it is still there, only time up to the last fix is known. */
export function visitText({ arrived, left, open, lastAt }: VisitInput): string {
  if (!arrived) return open ? "Not there yet" : "Not seen there";
  const until = left ?? lastAt;
  const spent = until ? duration(Math.max(0, (Date.parse(until) - Date.parse(arrived)) / 60_000)) : DASH;
  return left ? spent : open ? `${spent}, still there` : `${spent}, there at close`;
}
