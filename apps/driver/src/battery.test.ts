import { describe, expect, it } from "vitest";

import { percent, watchBattery } from "./battery";

describe("battery", () => {
  it("is a whole percentage or nothing", () => {
    expect([percent(0), percent(0.554), percent(1)]).toEqual([0, 55, 100]);
    for (const bad of [undefined, null, Number.NaN, -0.1, 1.2, "0.5"]) expect(percent(bad)).toBeUndefined();
  });

  it("follows the live level, and is silent where the browser has none", async () => {
    const battery = { level: 0.8 };
    const read = await watchBattery({ getBattery: async () => battery });
    battery.level = 0.5;
    expect(read()).toBe(50);
    expect((await watchBattery({}))()).toBeUndefined();
    expect((await watchBattery({ getBattery: () => Promise.reject(new Error("no")) }))()).toBeUndefined();
  });
});
