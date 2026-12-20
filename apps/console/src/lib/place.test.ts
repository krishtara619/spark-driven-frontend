import { describe, expect, it } from "vitest";

import { hasPlace, placeBody } from "./place";

const EMPTY = { label: "", lat: "", lon: "", radius_m: "1000" };

describe("trip places", () => {
  it("is nothing when left empty", () => {
    expect(hasPlace(EMPTY)).toBe(false);
    expect(placeBody({ ...EMPTY, label: "  " })).toBeNull();
  });

  it("asks for a position when only a name is given", () => {
    expect(hasPlace({ ...EMPTY, label: "Panipat" })).toBe(true);
  });

  it("sends numbers, a trimmed name and a default radius", () => {
    expect(placeBody({ label: " Panipat ", lat: "29.39", lon: "76.96", radius_m: "" })).toEqual({ lat: 29.39, lon: 76.96, radius_m: 1000, label: "Panipat" });
  });
});
