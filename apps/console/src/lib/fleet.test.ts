import { describe, expect, it } from "vitest";

import type { Driver } from "./api";
import { fleetView, wholeFleet } from "./fleet";

const driver = (id: number, at: string | null, free = false): Driver =>
  ({
    id,
    name: `D${id}`,
    available: free,
    last_location: at ? { lat: 20 + id, lon: 80 + id, at } : null,
  }) as unknown as Driver;

describe("all drivers on one map", () => {
  it("reads page after page until it has them all", async () => {
    const asked: number[] = [];
    const got = await wholeFleet(async (page) => {
      asked.push(page);
      return {
        items:
          page === 1 ? [driver(1, null), driver(2, null)] : [driver(3, null)],
        total: 3,
      };
    }, 2);
    expect(asked).toEqual([1, 2]);
    expect(got.drivers.map((d) => d.id)).toEqual([1, 2, 3]);
    expect(got.capped).toBe(false);
  });

  it("stops at the cap and says the company has more", async () => {
    const got = await wholeFleet(
      async () => ({ items: [driver(1, null), driver(2, null)], total: 99 }),
      2,
      3,
    );
    expect(got.drivers).toHaveLength(6);
    expect(got).toMatchObject({ total: 99, capped: true });
  });

  it("stops when a page comes back empty, whatever the total says", async () => {
    const got = await wholeFleet(
      async (page) => ({
        items: page === 1 ? [driver(1, null)] : [],
        total: 50,
      }),
      1,
      5,
    );
    expect(got.drivers).toHaveLength(1);
  });

  it("lists located drivers last seen first and only counts the rest", () => {
    const view = fleetView([
      driver(1, "2026-12-30T05:00:00Z"),
      driver(2, null),
      driver(3, "2026-12-30T07:00:00Z", true),
    ]);
    expect(view.located.map((d) => d.id)).toEqual([3, 1]);
    expect(view.unlocated).toBe(1);
    expect(view.pins).toEqual([
      { id: 3, lat: 23, lon: 83, free: true },
      { id: 1, lat: 21, lon: 81, free: false },
    ]);
  });
});
