import { describe, expect, it } from "vitest";

import { placeBody } from "./place";
import { tripChanges, tripForm } from "./tripEdit";

const trip = {
  vehicle_no: "HR55AB1234",
  driver_number: "9876543210",
  origin: { lat: 29.39, lon: 76.96, radius_m: 800, label: "Panipat plant" },
  destination: null,
  details: { driver_name: "Ramesh", lr_number: null },
};

describe("tripForm", () => {
  it("fills the form from the trip", () => {
    const f = tripForm(trip);
    expect(f.fields).toEqual({ vehicle_no: "HR55AB1234", driver_number: "9876543210", driver_name: "Ramesh", lr_number: "" });
    expect(f.origin).toEqual({ label: "Panipat plant", lat: "29.39", lon: "76.96", radius_m: "800" });
    expect(f.destination).toEqual({ label: "", lat: "", lon: "", radius_m: "1000" });
  });
});

describe("tripChanges", () => {
  const was = tripForm(trip);
  const edit = (fields = {}, more = {}) => tripChanges(was, { ...was, ...more, fields: { ...was.fields, ...fields } }, placeBody);

  it("is nothing when nothing changed", () => {
    expect(edit()).toBeNull();
    expect(edit({ vehicle_no: " hr55 ab1234 " })).toBeNull();
  });
  it("sends only what changed", () => {
    expect(edit({ vehicle_no: "rj09 gf7749" })).toEqual({ vehicle_no: "RJ09GF7749" });
    expect(edit({ driver_number: "9811100009" })).toEqual({ driver_number: "9811100009" });
    expect(edit({ lr_number: " LR-77 " })).toEqual({ details: { lr_number: "LR-77" } });
  });
  it("does not send an emptied text field", () => {
    expect(edit({ driver_name: "  " })).toBeNull();
    expect(edit({ vehicle_no: "" })).toBeNull();
  });
  it("sends a place that moved, was added or was removed", () => {
    expect(edit({}, { origin: { ...was.origin, radius_m: "1500" } })).toEqual({ origin: { lat: 29.39, lon: 76.96, radius_m: 1500, label: "Panipat plant" } });
    expect(edit({}, { destination: { label: "Kolkata port", lat: "22.54", lon: "88.31", radius_m: "1000" } })).toEqual({
      destination: { lat: 22.54, lon: 88.31, radius_m: 1000, label: "Kolkata port" },
    });
    expect(edit({}, { origin: { label: "", lat: "", lon: "", radius_m: "1000" } })).toEqual({ origin: null });
  });
});
