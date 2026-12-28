import type { PathPoint } from "./api";

const JITTER_M = 100; // the server's rule (HLD §15): a shorter move is GPS noise, not travel
const DAY_MS = 86_400_000;

export interface TripDay {
  day: number;
  date: string;
  firstPing: number;
  lastPing: number;
  firstAt: string;
  lastAt: string;
  km: number;
  points: PathPoint[];
}

function metres(a: PathPoint, b: PathPoint): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

/** The viewer's own calendar day of a fix, as YYYY-MM-DD. */
export function localDay(iso: string): string {
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

const dayNumber = (date: string) =>
  Math.round(Date.parse(`${date}T00:00:00Z`) / DAY_MS);

/** The trip split into calendar days, newest first (HLD §35). `path` is oldest first, as the API gives it. */
export function tripDays(
  path: PathPoint[],
  dayOf: (iso: string) => string = localDay,
): TripDay[] {
  const days: TripDay[] = [];
  let from: PathPoint | null = null;
  let first = 0;
  path.forEach((p, i) => {
    const date = dayOf(p.at);
    let day = days[days.length - 1];
    if (!day || day.date !== date) {
      if (!day) first = dayNumber(date);
      day = {
        day: dayNumber(date) - first + 1,
        date,
        firstPing: i + 1,
        lastPing: i + 1,
        firstAt: p.at,
        lastAt: p.at,
        km: 0,
        points: [],
      };
      days.push(day);
    }
    day.lastPing = i + 1;
    day.lastAt = p.at;
    day.points.push(p);
    const step = from ? metres(from, p) : 0;
    if (!from) from = p;
    else if (step >= JITTER_M) {
      day.km += step / 1000;
      from = p;
    }
  });
  return days.reverse();
}

/** One page of a day's pings, each with its number in the whole trip. */
export function dayPings(day: TripDay, page: number, pageSize: number) {
  const start = (page - 1) * pageSize;
  return {
    total: day.points.length,
    items: day.points
      .slice(start, start + pageSize)
      .map((p, i) => ({ ...p, n: day.firstPing + start + i })),
  };
}
