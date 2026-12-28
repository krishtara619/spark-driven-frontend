import type { Driver } from "./api";

/** What a new trip can take from a registered driver. The truck reference starts as his vehicle and stays editable. */
export function tripFromDriver(d: Pick<Driver, "name" | "number" | "vehicle_no">) {
  const vehicle = d.vehicle_no?.trim() ?? "";
  return { driver_number: d.number, driver_name: d.name.trim(), vehicle_no: vehicle, truck_ref: vehicle };
}
