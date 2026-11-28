export type LngLat = [number, number];

/** A geofence drawn as a 64-point polygon; good to well under a metre at the radii we allow (≤ 20 km). */
export function circle(lat: number, lon: number, radiusM: number, steps = 64): LngLat[] {
  const dLat = (radiusM / 6_371_000) * (180 / Math.PI);
  const dLon = dLat / Math.cos((lat * Math.PI) / 180);
  const ring: LngLat[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    ring.push([lon + dLon * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return ring;
}

export function bounds(points: LngLat[]): [LngLat, LngLat] | null {
  if (points.length === 0) return null;
  let [minX, minY] = points[0] as LngLat;
  let [maxX, maxY] = [minX, minY];
  for (const [x, y] of points) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  return [[minX, minY], [maxX, maxY]];
}
