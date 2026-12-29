import { describe, expect, it } from "vitest";

import { flowDash, flowLine } from "./flow";

describe("flowDash", () => {
  it("keeps every frame one dash and one gap long, so the line never jumps", () => {
    for (let step = 0; step < 28; step++) {
      const d = flowDash(step);
      expect(d.every((n) => n >= 0)).toBe(true);
      expect(d.reduce((a, b) => a + b, 0)).toBe(7);
    }
  });

  it("moves the dash forward and comes round again", () => {
    expect(flowDash(0)).toEqual([0, 4, 3]);
    expect(flowDash(2)).toEqual([1, 4, 2]);
    expect(flowDash(6)).toEqual([3, 4, 0]);
    expect(flowDash(8)).toEqual([0, 1, 3, 3]);
    expect(flowDash(14)).toEqual(flowDash(0));
    expect(flowDash(-1)).toEqual(flowDash(13));
  });
});

describe("flowLine", () => {
  const road: [number, number][] = [[76.9, 29.3], [77.5, 25], [78.4, 17.3]];
  const destination = { lat: 17.3, lon: 78.4 };
  const position = { lat: 28.6, lon: 77.2 };

  it("runs along the planned journey when there is one", () => {
    expect(flowLine(road, position, destination)).toBe(road);
  });

  it("runs from the truck to the destination when no start is known", () => {
    expect(flowLine([], position, destination)).toEqual([[77.2, 28.6], [78.4, 17.3]]);
  });

  it("is empty without a destination or without a truck", () => {
    expect(flowLine([], position, null)).toEqual([]);
    expect(flowLine([], null, destination)).toEqual([]);
  });
});
