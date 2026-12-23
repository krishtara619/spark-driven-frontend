import { ApiError } from "@spark/api";
import { describe, expect, it } from "vitest";

import { cleanNumber, driverRefused, existingDriverId, inviteMessage, km, parseLatLon, presence } from "./drivers";

const NOW = Date.parse("2026-11-30T10:00:00Z");
const at = (minutesAgo: number) => new Date(NOW - minutesAgo * 60_000).toISOString();

describe("drivers", () => {
  it("presence follows the 10-minute phone cadence, with slack for one missed fix", () => {
    expect(presence({ status: "active", last_location: { at: at(5) } }, NOW)).toBe("live");
    expect(presence({ status: "active", last_location: { at: at(24) } }, NOW)).toBe("live");
    expect(presence({ status: "active", last_location: { at: at(26) } }, NOW)).toBe("stale");
    expect(presence({ status: "active", last_location: null }, NOW)).toBe("none");
    expect(presence({ status: "disabled", last_location: { at: at(1) } }, NOW)).toBe("none");
  });

  it("distances read like a dispatcher talks", () => {
    expect(km(0.04)).toBe("40 m");
    expect(km(0.69)).toBe("690 m");
    expect(km(3.456)).toBe("3.5 km");
    expect(km(24.3)).toBe("24 km");
  });

  it("numbers are cleaned the same way the trip form cleans them", () => {
    expect(cleanNumber(" +91 98765-43210 ")).toBe("+919876543210");
    expect(cleanNumber("98765 43210")).toBe("9876543210");
  });

  it("the invite message carries the code and nothing else secret", () => {
    const msg = inviteMessage("Acme Logistics", "ABCD2345", "https://spark.example/");
    expect(msg).toContain("enter this code: ABCD2345");
    expect(msg).toContain("Acme Logistics");
    expect(msg).toContain("https://spark.example/api/v1/app/install/ABCD2345\n");
    expect(msg).not.toContain("Spark ऐप");
  });

  it("refusals are explained in plain words", () => {
    expect(driverRefused(new ApiError(422, "bad_number"))).toMatch(/not a valid mobile number/);
    expect(driverRefused(new ApiError(409, "Conflict", { detail: { code: "driver_exists", driver_id: 7 } }))).toMatch(/already/);
    expect(driverRefused(new ApiError(409, "driver_disabled"))).toMatch(/disabled/);
    expect(driverRefused(new ApiError(403, "API key lacks scope drivers:write"))).toMatch(/permission/);
    expect(driverRefused(new Error("boom"))).toBe("boom");
  });

  it("a duplicate invite points at the driver who already exists", () => {
    expect(existingDriverId(new ApiError(409, "Conflict", { detail: { code: "driver_exists", driver_id: 7 } }))).toBe(7);
    expect(existingDriverId(new ApiError(409, "driver_disabled"))).toBeNull();
    expect(existingDriverId(new Error("x"))).toBeNull();
  });

  it("typed coordinates are read in the forms people paste them", () => {
    expect(parseLatLon("28.6139, 77.2090")).toEqual({ lat: 28.6139, lon: 77.209 });
    expect(parseLatLon("28.6139 77.2090")).toEqual({ lat: 28.6139, lon: 77.209 });
    expect(parseLatLon(" 19.07,72.87 ")).toEqual({ lat: 19.07, lon: 72.87 });
    expect(parseLatLon("91, 77")).toBeNull();
    expect(parseLatLon("28.6, 181")).toBeNull();
    expect(parseLatLon("Delhi")).toBeNull();
    expect(parseLatLon("")).toBeNull();
  });
});
