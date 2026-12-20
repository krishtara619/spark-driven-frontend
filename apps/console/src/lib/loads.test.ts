import { describe, expect, it } from "vitest";

import { ApiError } from "./api";
import { cheaperRate, driverLate, loadError, loadPlaceBody, localInput, needsTruck, NO_PLACE, perVehicle, rateText, rupees, stateOfPincode, STATES, timeLeft, toIso } from "./loads";

const refused = (status: number, detail: unknown) => {
  const e = new ApiError(status, typeof detail === "string" ? detail : "refused");
  Object.assign(e, { body: { detail } });
  return e;
};

describe("state from a pincode", () => {
  it.each([
    ["132001", "Haryana"], ["370421", "Gujarat"], ["110001", "Delhi"], ["403001", "Goa"], ["160017", "Chandigarh"], ["194101", "Ladakh"],
    ["737101", "Sikkim"], ["799001", "Tripura"], ["834001", "Jharkhand"], ["800001", "Bihar"], ["700001", "West Bengal"],
  ])("%s is %s", (pin, state) => expect(stateOfPincode(pin)).toBe(state));
  it("stays silent where it cannot be sure", () => {
    for (const pin of ["", "1320", "032001", "abcdef", "247001", "605001", "814112", "990001"]) expect(stateOfPincode(pin)).toBeNull();
  });
  it("offers every state once", () => expect(new Set(STATES).size).toBe(39));
});

describe("money", () => {
  it("writes rupees the Indian way", () => {
    expect(rupees(161250)).toBe("₹1,61,250");
    expect(rateText(2450.5, "per_ton")).toBe("₹2,450.5 per ton");
    expect(rateText(60000, "full_truck")).toBe("₹60,000 per vehicle");
  });
  it("works out one vehicle", () => {
    expect(perVehicle(2450, "per_ton", 25)).toBe(61250);
    expect(perVehicle(0.1, "per_ton", 3)).toBe(0.3);
    expect(perVehicle(60000, "full_truck", 25)).toBe(60000);
  });
});

describe("time", () => {
  const now = Date.parse("2026-12-20T10:00:00Z");
  it("counts down", () => {
    expect(timeLeft("2026-12-20T10:25:30Z", now)).toBe("25 min left");
    expect(timeLeft("2026-12-20T12:05:00Z", now)).toBe("2 h 5 min left");
    expect(timeLeft("2026-12-24T10:00:00Z", now)).toBe("4 days left");
    expect(timeLeft("2026-12-20T09:59:00Z", now)).toBe("time over");
  });
  it("a local input goes out and comes back as the same minute", () => {
    const at = new Date(2026, 11, 5, 9, 7);
    expect(localInput(at)).toBe("2026-12-05T09:07");
    expect(Date.parse(toIso(localInput(at)))).toBe(at.getTime());
  });
  it("knows a driver is late only while one is awaited", () => {
    expect(driverLate({ status: "waiting", assign_by: "2026-12-20T09:00:00Z" }, now)).toBe(true);
    expect(driverLate({ status: "waiting", assign_by: "2026-12-20T11:00:00Z" }, now)).toBe(false);
    expect(driverLate({ status: "trip", assign_by: "2026-12-20T09:00:00Z" }, now)).toBe(false);
  });
});

it("a place needs a position, an area and a state", () => {
  const full = { ...NO_PLACE, area: " Karnal ", state: "Haryana" as const, at: { lat: 29.68, lon: 76.99 } };
  expect(loadPlaceBody(full)).toEqual({ lat: 29.68, lon: 76.99, radius_m: 1000, area: "Karnal", pincode: null, state: "Haryana", address: null });
  expect(loadPlaceBody({ ...full, at: null })).toBeNull();
  expect(loadPlaceBody({ ...full, state: "" })).toBeNull();
  expect(loadPlaceBody({ ...full, area: " " })).toBeNull();
});

it("counts the vehicles that still need a driver", () => {
  const award = { id: 1, rate: 1, assign_by: "", driver: null, vehicle_no: null, trip_id: null };
  expect(needsTruck({ awards: [{ ...award, status: "waiting" }, { ...award, status: "trip" }] })).toBe(1);
});

describe("refusals", () => {
  it("finds the cheaper rate", () => {
    expect(cheaperRate(refused(422, { code: "reason_required", cheapest: 2300 }))).toBe(2300);
    expect(cheaperRate(refused(422, "reason_required"))).toBeNull();
    expect(cheaperRate(refused(422, [{ msg: "x" }]))).toBeNull();
  });
  it("speaks plainly", () => {
    expect(loadError(refused(409, { code: "rate_changed", rate: 1 }))?.message).toMatch(/just changed/);
    expect(loadError(refused(409, "driver_on_trip"))?.message).toMatch(/another trip/);
    expect(loadError(refused(422, [{ msg: "x" }]))?.message).toMatch(/Check the fields/);
    expect(loadError(null)).toBeNull();
  });
});
