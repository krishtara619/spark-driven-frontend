import { ApiError } from "@spark/api";

/** The phone reports every 10 minutes in presence mode; one missed fix is still "live". */
const LIVE_MIN = 25;

export type Presence = "live" | "stale" | "none";

export function presence(d: { status: string; last_location?: { at: string } | null }, now = Date.now()): Presence {
  if (d.status !== "active" || !d.last_location) return "none";
  return now - Date.parse(d.last_location.at) <= LIVE_MIN * 60_000 ? "live" : "stale";
}

export function km(distance: number): string {
  if (distance < 1) return `${Math.round(distance * 1000)} m`;
  if (distance < 10) return `${distance.toFixed(1)} km`;
  return `${Math.round(distance)} km`;
}

export const cleanNumber = (raw: string) => raw.replace(/[^\d+]/g, "");

/** `site` is this website's address: the install link works for the holder of the code, without a sign-in (HLD §30). */
export function inviteMessage(company: string, code: string, site: string): string {
  return (
    `${company} uses the iSoch Track app to see your truck's location during trips.\n` +
    `1. Install the app: ${site.replace(/\/+$/, "")}/api/v1/app/install/${code}\n` +
    `2. Open it and enter this code: ${code}\n` +
    `You can stop sharing at any time in the app.\n` +
    `iSoch Track ऐप ऊपर के लिंक से इंस्टॉल करें, खोलें और कोड डालें। आप ऐप में कभी भी शेयर करना बंद कर सकते हैं।`
  );
}

type Body = { detail?: { code?: string; driver_id?: number } };

export function existingDriverId(e: unknown): number | null {
  if (!(e instanceof ApiError) || e.status !== 409) return null;
  const detail = (e.body as Body | undefined)?.detail;
  return detail?.code === "driver_exists" && typeof detail.driver_id === "number" ? detail.driver_id : null;
}

const REFUSED: Record<string, string> = {
  bad_number: "That is not a valid mobile number.",
  driver_disabled: "This driver is disabled. Enable the driver first.",
  bad_transporter: "That transporter no longer exists. Pick another.",
};

/** Plain words for a refusal; the server's own text for anything unknown. */
export function driverRefused(e: unknown): string {
  if (existingDriverId(e) !== null) return "This driver is already in your list.";
  if (e instanceof ApiError) {
    if (REFUSED[e.detail]) return REFUSED[e.detail] as string;
    if (e.status === 403) return "You do not have permission to do this.";
    return e.detail;
  }
  return e instanceof Error ? e.message : "Something went wrong";
}

/** "28.61, 77.21" or "28.61 77.21", as copied from a map app. */
export function parseLatLon(text: string): { lat: number; lon: number } | null {
  const parts = text.trim().split(/[\s,]+/).filter(Boolean);
  if (parts.length !== 2) return null;
  const [lat, lon] = parts.map(Number) as [number, number];
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}
