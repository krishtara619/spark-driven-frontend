import { describe, expect, it } from "vitest";

import { tripFromDriver } from "./tripFromDriver";

describe("tripFromDriver", () => {
  it("fills the trip with the driver's number, name and vehicle", () => {
    expect(tripFromDriver({ name: " manjit singh ", number: "+916291218977", vehicle_no: "WB11Q3377" })).toEqual({
      driver_number: "+916291218977",
      driver_name: "manjit singh",
      vehicle_no: "WB11Q3377",
      truck_ref: "WB11Q3377",
    });
  });

  it("leaves the vehicle and the reference empty when he has none", () => {
    expect(tripFromDriver({ name: "Ramesh", number: "+919876543210", vehicle_no: null })).toEqual({
      driver_number: "+919876543210",
      driver_name: "Ramesh",
      vehicle_no: "",
      truck_ref: "",
    });
  });
});
