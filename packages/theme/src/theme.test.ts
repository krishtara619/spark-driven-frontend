import { describe, expect, it } from "vitest";

import { next, resolveWith } from "./index";

describe("theme", () => {
  it("system follows the OS, explicit choices win", () => {
    expect(resolveWith("system", true)).toBe("dark");
    expect(resolveWith("system", false)).toBe("light");
    expect(resolveWith("light", true)).toBe("light");
    expect(resolveWith("dark", false)).toBe("dark");
  });
  it("cycles light → dark → system → light", () => {
    expect([next("light"), next("dark"), next("system")]).toEqual(["dark", "system", "light"]);
  });
});
