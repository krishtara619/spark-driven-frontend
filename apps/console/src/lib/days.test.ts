import { describe, expect, it } from "vitest";

import type { PathPoint } from "./api";
import { dayPings, type TripDay, tripDays } from "./days";

const KM = 1 / 111.195;
const fix = (at: string, km: number): PathPoint =>
  ({ at, lat: 28 + km * KM, lon: 77, source: "app" }) as PathPoint;
const utcDay = (iso: string) => iso.slice(0, 10);
const days = (path: PathPoint[]) => tripDays(path, utcDay);
const nth = <T>(list: T[], i: number): T => {
  const x = list[i];
  if (x === undefined) throw new Error(`no item ${i}`);
  return x;
};
const minute = (i: number) => `2026-11-28T10:${String(i).padStart(2, "0")}:00Z`;

describe("the trip day by day", () => {
  it("has no days without fixes", () => {
    expect(days([])).toEqual([]);
  });

  it("numbers days from the first fix and lists the newest first", () => {
    const got = days([
      fix("2026-11-28T17:00:00Z", 0),
      fix("2026-11-28T20:00:00Z", 18),
      fix("2026-11-29T06:00:00Z", 50),
      fix("2026-11-30T06:00:00Z", 50),
    ]);
    expect(got.map((d) => [d.day, d.date, d.firstPing, d.lastPing])).toEqual([
      [3, "2026-11-30", 4, 4],
      [2, "2026-11-29", 3, 3],
      [1, "2026-11-28", 1, 2],
    ]);
    expect(nth(got, 2).firstAt).toBe("2026-11-28T17:00:00Z");
    expect(nth(got, 2).lastAt).toBe("2026-11-28T20:00:00Z");
  });

  it("adds up the distance per day, the move over midnight going to the day it ends in", () => {
    const got = days([
      fix("2026-11-28T17:00:00Z", 0),
      fix("2026-11-28T20:00:00Z", 18),
      fix("2026-11-29T06:00:00Z", 50),
    ]);
    expect(nth(got, 1).km).toBeCloseTo(18, 1);
    expect(nth(got, 0).km).toBeCloseTo(32, 1);
  });

  it("does not count GPS jitter, however many fixes a parked truck sends", () => {
    const parked = Array.from({ length: 30 }, (_, i) =>
      fix(minute(i), (i % 2) * 0.05),
    );
    expect(nth(days(parked), 0).km).toBe(0);
  });

  it("counts small steps once they add up to a real move", () => {
    const creeping = Array.from({ length: 11 }, (_, i) =>
      fix(minute(i), i * 0.06),
    );
    expect(nth(days(creeping), 0).km).toBeCloseTo(0.6, 1);
  });

  it("skips a day with no fix but keeps counting calendar days", () => {
    expect(
      days([
        fix("2026-11-28T10:00:00Z", 0),
        fix("2026-12-01T10:00:00Z", 5),
      ]).map((d) => d.day),
    ).toEqual([4, 1]);
  });

  it("pages a day's pings with their trip-wide numbers, oldest first", () => {
    const path = Array.from({ length: 45 }, (_, i) =>
      fix(
        `2026-11-29T${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}:00Z`,
        i,
      ),
    );
    const day: TripDay = nth(
      days([fix("2026-11-28T23:00:00Z", 0), ...path]),
      0,
    );
    const one = dayPings(day, 1, 20);
    expect(one.total).toBe(45);
    expect(one.items).toHaveLength(20);
    expect(nth(one.items, 0).n).toBe(2);
    expect(dayPings(day, 3, 20).items.map((p) => p.n)).toEqual([
      42, 43, 44, 45, 46,
    ]);
    expect(dayPings(day, 9, 20).items).toEqual([]);
  });
});
