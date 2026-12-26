import type { Schemas } from "@spark/api";

import type { LngLat } from "./geo";
import { duration } from "./progress";

export type Road = Schemas["RoadOut"];
type Point = { lat: number; lon: number };
type Ends = { origin?: Point | null; destination?: Point | null; start_point?: Point | null };

/** Google's encoded polyline, precision 5, as [lon, lat]. A line cut short gives the points before the cut. */
export function decodePolyline(text: string): LngLat[] {
  const out: LngLat[] = [];
  let i = 0;
  let lat = 0;
  let lon = 0;
  const next = (): number | null => {
    let value = 0;
    let shift = 0;
    for (;;) {
      if (i >= text.length) return null;
      const byte = text.charCodeAt(i++) - 63;
      value |= (byte & 0x1f) << shift;
      shift += 5;
      if (byte < 0x20) return value & 1 ? ~(value >> 1) : value >> 1;
    }
  };
  for (;;) {
    const dLat = next();
    const dLon = dLat == null ? null : next();
    if (dLat == null || dLon == null) return out;
    lat += dLat;
    lon += dLon;
    if (Math.abs(lat) > 9_000_000 || Math.abs(lon) > 18_000_000) return [];
    out.push([lon / 1e5, lat / 1e5]);
  }
}

/** The planned journey: the road when there is one, else a straight line between the two ends. */
export function plan(trip: Ends, road: Road | null | undefined): { line: LngLat[]; road: boolean } {
  const from = trip.origin ?? trip.start_point;
  const to = trip.destination;
  if (!from || !to) return { line: [], road: false };
  const line = road ? decodePolyline(road.polyline) : [];
  if (line.length >= 2) return { line, road: true };
  return { line: [[from.lon, from.lat], [to.lon, to.lat]], road: false };
}

const num = (n: number) => String(+n.toFixed(7));

/** One line with a point's details, in the form FreightTiger copies. */
export const pingText = (p: { address: string | null | undefined; lat: number; lon: number }): string =>
  `Address : ${p.address?.trim() || "Not available"} | Latitude : ${num(p.lat)} | Longitude : ${num(p.lon)}`;

export function nearest<T extends Point>(items: T[], at: LngLat): T | null {
  let best: T | null = null;
  let least = Infinity;
  const k = Math.cos((at[1] * Math.PI) / 180);
  for (const item of items) {
    const d = ((item.lon - at[0]) * k) ** 2 + (item.lat - at[1]) ** 2;
    if (d < least) [best, least] = [item, d];
  }
  return best;
}

export const roadText = (road: Road): string => `${Math.round(road.km)} km by road, about ${duration(road.minutes)}`;
