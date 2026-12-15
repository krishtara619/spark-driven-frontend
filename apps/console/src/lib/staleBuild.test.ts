import { describe, expect, it } from "vitest";

import { isMissingPart, mayReload, RELOAD_GAP_MS } from "./staleBuild";

describe("mayReload", () => {
  it("reloads the first time and after the gap", () => {
    expect(mayReload(1_000_000, null)).toBe(true);
    expect(mayReload(1_000_000, 1_000_000 - RELOAD_GAP_MS - 1)).toBe(true);
  });
  it("never reloads twice in a row", () => {
    expect(mayReload(1_000_000, 1_000_000 - 500)).toBe(false);
    expect(mayReload(1_000_000, 1_000_000 - RELOAD_GAP_MS)).toBe(false);
  });
  it("treats a damaged stored time as none", () => {
    expect(mayReload(1_000_000, Number("x"))).toBe(true);
  });
});

describe("isMissingPart", () => {
  it("knows each browser's wording", () => {
    expect(isMissingPart(new TypeError("Failed to fetch dynamically imported module: https://x/assets/AdminTenants-CFLnXE1S.js"))).toBe(true);
    expect(isMissingPart(new TypeError("error loading dynamically imported module"))).toBe(true);
    expect(isMissingPart(new TypeError("Importing a module script failed."))).toBe(true);
    expect(isMissingPart(new Error("Unable to preload CSS for /assets/x.css"))).toBe(true);
  });
  it("leaves every other error alone", () => {
    expect(isMissingPart(new Error("Cannot read properties of undefined"))).toBe(false);
    expect(isMissingPart("Failed to fetch dynamically imported module")).toBe(false);
    expect(isMissingPart(null)).toBe(false);
  });
});
