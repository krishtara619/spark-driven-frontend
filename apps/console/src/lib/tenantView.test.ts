import { describe, expect, it } from "vitest";

import { initials, pingPulse, share } from "./tenantView";

describe("initials", () => {
  it("takes the first letters of the first two words", () => {
    expect(initials("I Soch")).toBe("IS");
    expect(initials("acme logistics pvt ltd")).toBe("AL");
  });
  it("takes two letters of a single word", () => {
    expect(initials("Nitin")).toBe("NI");
    expect(initials("x")).toBe("X");
  });
  it("ignores spare spaces and symbols, and never returns nothing", () => {
    expect(initials("  (Sharma)   Roadlines ")).toBe("SR");
    expect(initials("")).toBe("?");
    expect(initials("— —")).toBe("?");
  });
});

describe("share", () => {
  it("is the part of the whole, between 0 and 1", () => {
    expect(share(1, 4)).toBe(0.25);
    expect(share(0, 4)).toBe(0);
    expect(share(9, 4)).toBe(1);
  });
  it("is 0 when there is nothing", () => {
    expect(share(0, 0)).toBe(0);
    expect(share(3, 0)).toBe(0);
  });
});

describe("pingPulse", () => {
  it("says there is nothing yet", () => {
    expect(pingPulse(0, 0)).toEqual({ average: 0, today: 0, usual: 0, mood: "none" });
  });
  it("compares the last day with the 30-day daily average", () => {
    expect(pingPulse(300, 3000)).toMatchObject({ average: 100, mood: "busier", today: 1 });
    expect(pingPulse(300, 3000).usual).toBeCloseTo(1 / 3);
    expect(pingPulse(10, 3000)).toMatchObject({ mood: "quieter", usual: 1, today: 0.1 });
    expect(pingPulse(100, 3000).mood).toBe("usual");
    expect(pingPulse(0, 3000).mood).toBe("quieter");
  });
  it("rounds the average to a whole number once it is 10 or more, else one decimal", () => {
    expect(pingPulse(7, 7).average).toBe(0.2);
    expect(pingPulse(0, 1000).average).toBe(33);
  });
});
