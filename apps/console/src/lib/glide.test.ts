import { describe, expect, it } from "vitest";

import { facesLeft, glide, trail } from "./glide";

describe("glide", () => {
  it("starts at the old place and ends exactly at the new one", () => {
    expect(glide([76, 29], [77, 30], 0)).toEqual([76, 29]);
    expect(glide([76, 29], [77, 30], 1)).toEqual([77, 30]);
  });

  it("is between the two on the way, slowing at the end", () => {
    const [x, y] = glide([0, 0], [10, 20], 0.5);
    expect(x).toBeGreaterThan(5);
    expect(x).toBeLessThan(10);
    expect(y).toBeCloseTo(x * 2);
  });

  it("clamps a step outside 0..1", () => {
    expect(glide([0, 0], [10, 10], -1)).toEqual([0, 0]);
    expect(glide([0, 0], [10, 10], 4)).toEqual([10, 10]);
  });
});

describe("facesLeft", () => {
  it("faces west when the longitude falls and east when it rises", () => {
    expect(facesLeft([77, 29], [76.9, 29], false)).toBe(true);
    expect(facesLeft([76.9, 29], [77, 29], true)).toBe(false);
  });

  it("keeps its direction for a move straight north or a GPS wobble", () => {
    expect(facesLeft([77, 29], [77, 29.5], true)).toBe(true);
    expect(facesLeft([77, 29], [77.000001, 29], true)).toBe(true);
    expect(facesLeft([77, 29], [76.999999, 29], false)).toBe(false);
  });
});

describe("trail", () => {
  it("ends the line at the truck while it is gliding to the last point", () => {
    expect(trail([[1, 1], [2, 2], [3, 3]], [3, 3], [2.5, 2.5])).toEqual([[1, 1], [2, 2], [2.5, 2.5]]);
  });

  it("leaves the line alone when its end is not where the truck is going", () => {
    const line: [number, number][] = [[1, 1], [2, 2]];
    expect(trail(line, [9, 9], [5, 5])).toBe(line);
    expect(trail([], [9, 9], [5, 5])).toEqual([]);
  });
});
