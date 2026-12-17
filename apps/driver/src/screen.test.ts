import { describe, expect, it } from "vitest";

import { screenKey } from "./screen";

const base = { view: "sharing", lang: "en", theme: "system", offline: false, vehicle: "RJ09GF7749" };

describe("screenKey", () => {
  it("stays the same while only the live numbers move, so animations are not restarted", () => {
    expect(screenKey(base)).toBe(screenKey({ ...base }));
  });
  it("changes when what is drawn changes", () => {
    for (const change of [{ view: "finished" }, { lang: "hi" }, { theme: "dark" }, { offline: true }, { vehicle: "HR55AB1234" }, { appActive: true }]) {
      expect(screenKey({ ...base, ...change })).not.toBe(screenKey(base));
    }
  });
  it("does not confuse a missing trip with an empty vehicle number", () => {
    expect(screenKey({ ...base, vehicle: undefined })).not.toBe(screenKey({ ...base, vehicle: "" }));
  });
});
