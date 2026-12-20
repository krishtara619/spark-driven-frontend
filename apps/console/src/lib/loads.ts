import { ApiError, type HisLoad, type LoadAward, type StateName } from "./api";

type Basis = "per_ton" | "full_truck" | (string & {});
type Body = { detail?: { code?: string; cheapest?: number; rate?: number } };

/** Keyed by the API's own list, so a state missing here does not compile. */
const ALL_STATES: Record<StateName, true> = {
  "Andaman and Nicobar": true, "Andhra Pradesh": true, "Arunachal Pradesh": true, Assam: true, Bihar: true, Chandigarh: true,
  Chhattisgarh: true, "Dadra, Daman and Diu": true, Delhi: true, Goa: true, Gujarat: true, Haryana: true, "Himachal Pradesh": true,
  "Jammu and Kashmir": true, Jharkhand: true, Karnataka: true, Kerala: true, Ladakh: true, Lakshadweep: true, "Madhya Pradesh": true,
  Maharashtra: true, Manipur: true, Meghalaya: true, Mizoram: true, Nagaland: true, Odisha: true, Puducherry: true, Punjab: true,
  Rajasthan: true, Sikkim: true, "Tamil Nadu": true, Telangana: true, Tripura: true, "Uttar Pradesh": true, Uttarakhand: true,
  "West Bengal": true, Bangladesh: true, Bhutan: true, Nepal: true,
};
export const STATES = Object.keys(ALL_STATES) as StateName[];

/** First digits of an Indian pincode → state; the longest match wins, null where a range is shared. */
const PIN: Record<string, StateName | null> = {
  11: "Delhi", 12: "Haryana", 13: "Haryana", 14: "Punjab", 15: "Punjab", 160: "Chandigarh", 17: "Himachal Pradesh",
  18: "Jammu and Kashmir", 19: "Jammu and Kashmir", 194: "Ladakh", 20: "Uttar Pradesh", 21: "Uttar Pradesh", 22: "Uttar Pradesh",
  23: "Uttar Pradesh", 24: "Uttar Pradesh", 25: "Uttar Pradesh", 26: "Uttar Pradesh", 27: "Uttar Pradesh", 28: "Uttar Pradesh",
  244: null, 246: null, 247: null, 248: "Uttarakhand", 249: "Uttarakhand", 262: null, 263: "Uttarakhand",
  30: "Rajasthan", 31: "Rajasthan", 32: "Rajasthan", 33: "Rajasthan", 34: "Rajasthan",
  36: "Gujarat", 37: "Gujarat", 38: "Gujarat", 39: "Gujarat", 396: null,
  40: "Maharashtra", 41: "Maharashtra", 42: "Maharashtra", 43: "Maharashtra", 44: "Maharashtra", 403: "Goa",
  45: "Madhya Pradesh", 46: "Madhya Pradesh", 47: "Madhya Pradesh", 48: "Madhya Pradesh", 49: "Chhattisgarh",
  50: "Telangana", 51: "Andhra Pradesh", 52: "Andhra Pradesh", 53: "Andhra Pradesh",
  56: "Karnataka", 57: "Karnataka", 58: "Karnataka", 59: "Karnataka",
  60: "Tamil Nadu", 61: "Tamil Nadu", 62: "Tamil Nadu", 63: "Tamil Nadu", 64: "Tamil Nadu", 605: null,
  67: "Kerala", 68: "Kerala", 69: "Kerala",
  70: "West Bengal", 71: "West Bengal", 72: "West Bengal", 73: "West Bengal", 74: "West Bengal", 737: "Sikkim", 744: "Andaman and Nicobar",
  75: "Odisha", 76: "Odisha", 77: "Odisha", 78: "Assam",
  790: "Arunachal Pradesh", 791: "Arunachal Pradesh", 792: "Arunachal Pradesh", 793: "Meghalaya", 794: "Meghalaya", 795: "Manipur",
  796: "Mizoram", 797: "Nagaland", 798: "Nagaland", 799: "Tripura",
  80: "Bihar", 84: "Bihar", 85: "Bihar", 811: "Bihar", 812: "Bihar", 821: "Bihar", 823: "Bihar", 824: "Bihar",
  822: "Jharkhand", 825: "Jharkhand", 826: "Jharkhand", 827: "Jharkhand", 828: "Jharkhand", 829: "Jharkhand", 83: "Jharkhand",
};

export function stateOfPincode(pin: string): StateName | null {
  if (!/^[1-9]\d{5}$/.test(pin)) return null;
  const three = pin.slice(0, 3);
  return three in PIN ? (PIN[three] ?? null) : (PIN[pin.slice(0, 2)] ?? null);
}

export type LoadPlace = { area: string; pincode: string; state: StateName | ""; address: string; at: { lat: number; lon: number } | null };
export const NO_PLACE: LoadPlace = { area: "", pincode: "", state: "", address: "", at: null };

/** Null until the form has everything a load needs of a place. */
export const loadPlaceBody = (p: LoadPlace) =>
  p.at && p.state && p.area.trim()
    ? { ...p.at, radius_m: 1000, area: p.area.trim(), pincode: p.pincode.trim() || null, state: p.state, address: p.address.trim() || null }
    : null;

export const rupees = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
export const rateText = (rate: number, basis: Basis) => `${rupees(rate)} ${basis === "per_ton" ? "per ton" : "per vehicle"}`;

/** What one vehicle costs at this rate. */
export const perVehicle = (rate: number, basis: Basis, weightT: number) => (basis === "per_ton" ? Math.round(rate * weightT * 100) / 100 : rate);

export const placeText = (p: { area: string; pincode?: string | null }) => [p.area, p.pincode].filter(Boolean).join(" ");

export function timeLeft(iso: string, now = Date.now()): string {
  const min = Math.floor((Date.parse(iso) - now) / 60_000);
  if (min < 0) return "time over";
  if (min < 60) return `${min} min left`;
  const h = Math.floor(min / 60);
  return h < 48 ? `${h} h ${min % 60} min left` : `${Math.floor(h / 24)} days left`;
}

/** Local wall-clock text for <input type="datetime-local">. */
export function localInput(at: Date): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}T${two(at.getHours())}:${two(at.getMinutes())}`;
}
export const toIso = (local: string) => new Date(local).toISOString();

export const DECLINE = [
  { value: "no_truck", label: "No truck free" },
  { value: "low_rate", label: "Rate too low" },
  { value: "route", label: "Not my route" },
  { value: "time", label: "Time does not suit" },
  { value: "other", label: "Another reason" },
] as const;
export const declineText = (reason: string | null | undefined) => DECLINE.find((d) => d.value === reason)?.label ?? "Declined";

/** What a transporter is told about a load, in his words. */
export const STATE_TEXT: Record<string, string> = {
  open: "Open load",
  asked: "Rate wanted",
  quoted: "Rate sent",
  countered: "Lower rate asked",
  won: "Confirmed for you",
  lost: "Given to another",
  declined: "You said no",
  cancelled: "Cancelled",
  expired: "Time over",
};

export const needsTruck = (load: Pick<HisLoad, "awards">) => (load.awards ?? []).filter((a) => a.status === "waiting").length;
export const driverLate = (a: Pick<LoadAward, "status" | "assign_by">, now = Date.now()) => a.status === "waiting" && Date.parse(a.assign_by) <= now;

const detail = (e: unknown) => {
  const d = e instanceof ApiError ? (e.body as Body | undefined)?.detail : undefined;
  return typeof d === "object" && !Array.isArray(d) ? d : undefined;
};

/** The cheaper rate that makes a written reason necessary, else null. */
export const cheaperRate = (e: unknown): number | null => (detail(e)?.code === "reason_required" ? (detail(e)?.cheapest ?? null) : null);

const WORDS: Record<string, string> = {
  nobody_asked: "Choose at least one transporter, or open the load to all of them.",
  bad_transporter: "One of these transporters is switched off or no longer exists.",
  too_many_asked: "A load can be sent to at most 50 transporters.",
  quote_by_past: "The last time to give a rate must be in the future.",
  quote_by_after_loading: "The last time to give a rate must be before loading.",
  no_rate: "This transporter has no rate on this load now.",
  counter_not_lower: "Ask for less than the rate already given.",
  rate_changed: "The transporter just changed this rate. Look at the new one and confirm again.",
  not_enough_vehicles: "Not that many vehicles are left to confirm.",
  reason_required: "Write why.",
  transporter_disabled: "This transporter is switched off.",
  trip_open: "The trip is already open.",
  load_closed: "This load is no longer open.",
  too_late: "The time to give a rate is over.",
  too_many_vehicles: "The load needs fewer vehicles than that.",
  too_many_changes: "This rate was changed too many times.",
  counter_changed: "The company changed its offer. Look at it again.",
  nothing_to_fill: "No confirmed vehicle is waiting for a driver.",
  driver_disabled: "This driver is switched off.",
  driver_on_trip: "This driver is on another trip. Close that trip first.",
  vehicle_used: "This vehicle is already on this load.",
  try_again: "Somebody changed this load at the same moment. Try again.",
  "Load not found": "This load is no longer available to you.",
};

export function loadError(e: unknown): Error | null {
  if (!e) return null;
  if (!(e instanceof ApiError)) return e instanceof Error ? e : new Error("Something went wrong");
  const word = WORDS[detail(e)?.code ?? e.detail];
  if (word) return new Error(word);
  if (e.status === 429) return new Error("Too many requests. Wait a minute and try again.");
  if (e.status === 403) return new Error("You do not have permission to do this.");
  if (e.status === 422) return new Error("Check the fields: something is missing or not valid.");
  return new Error(e.detail);
}
