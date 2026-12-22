import type { Trip } from "./api";
import type { Place } from "./place";

type Fence = { lat: number; lon: number; radius_m?: number | null; label?: string | null } | null | undefined;
type Fields = { vehicle_no: string; driver_number: string; driver_name: string; lr_number: string };
export type TripForm = { fields: Fields; origin: Place; destination: Place };
type PlaceBody = { lat: number; lon: number; radius_m: number; label: string | null } | null;

const place = (g: Fence): Place => (g ? { label: g.label ?? "", lat: String(g.lat), lon: String(g.lon), radius_m: String(g.radius_m ?? 1000) } : { label: "", lat: "", lon: "", radius_m: "1000" });
const plate = (s: string) => s.trim().toUpperCase().replace(/\s+/g, "");
const same = (a: Place, b: Place) => a.label.trim() === b.label.trim() && a.lat === b.lat && a.lon === b.lon && a.radius_m === b.radius_m;

export const tripForm = (t: Pick<Trip, "vehicle_no" | "driver_number" | "origin" | "destination" | "details">): TripForm => ({
  fields: { vehicle_no: t.vehicle_no, driver_number: t.driver_number, driver_name: t.details?.driver_name ?? "", lr_number: t.details?.lr_number ?? "" },
  origin: place(t.origin),
  destination: place(t.destination),
});

/** The PATCH body: only what differs from the trip as it was opened in the form; null when nothing does.
 *  An emptied text field is not sent: the API keeps a detail until a new value replaces it. */
export type TripChanges = {
  vehicle_no?: string;
  driver_number?: string;
  origin?: PlaceBody;
  destination?: PlaceBody;
  details?: { driver_name?: string; lr_number?: string };
};

export function tripChanges(was: TripForm, now: TripForm, placeBody: (p: Place) => PlaceBody): TripChanges | null {
  const body: TripChanges = {};
  const details: NonNullable<TripChanges["details"]> = {};
  const vehicle = plate(now.fields.vehicle_no);
  const name = now.fields.driver_name.trim();
  const lr = now.fields.lr_number.trim();
  if (vehicle && vehicle !== was.fields.vehicle_no) body.vehicle_no = vehicle;
  if (now.fields.driver_number && now.fields.driver_number !== was.fields.driver_number) body.driver_number = now.fields.driver_number;
  if (!same(now.origin, was.origin)) body.origin = placeBody(now.origin);
  if (!same(now.destination, was.destination)) body.destination = placeBody(now.destination);
  if (name && name !== was.fields.driver_name) details.driver_name = name;
  if (lr && lr !== was.fields.lr_number) details.lr_number = lr;
  if (Object.keys(details).length) body.details = details;
  return Object.keys(body).length ? body : null;
}
