const LIVE_MS = 10 * 60_000;

export function timeAgo(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return "never";
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} d ago`;
}

export const isLive = (iso: string | null | undefined, now = Date.now()) => !!iso && now - Date.parse(iso) < LIVE_MS;

/** Live means an open trip with a fix inside 10 minutes; a closed trip is never live. */
export const tripLive = (t: { status: string; last_seen_at?: string | null }, now = Date.now()) =>
  t.status === "open" && isLive(t.last_seen_at, now);

export function dateTime(iso: string | null | undefined): string {
  return iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "–";
}

/** wa.me wants country code + number, digits only. Ten-digit numbers are Indian mobiles. */
export function whatsappUrl(number: string, text: string): string {
  const digits = number.replace(/\D/g, "");
  const full = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}

export function driverMessage(vehicle: string, link: string): string {
  return `Spark: please open this link and tap "Start sharing" for vehicle ${vehicle}.\n` +
    `कृपया यह लिंक खोलें और गाड़ी ${vehicle} के लिए "शेयर करना शुरू करें" दबाएँ।\n${link}`;
}

const SEND_REFUSED: Record<string, string> = {
  whatsapp_not_configured: "Automatic WhatsApp is not set up on this server. Create a link and send it yourself.",
  link_cooldown: "The link was sent a moment ago. Wait two minutes before sending again.",
  link_daily_cap: "This driver has been sent the link too many times today.",
  link_number_cap: "This phone has been sent too many links today, across all trips.",
  link_tenant_cap: "Your account has reached its daily limit for WhatsApp links.",
  bad_number: "The driver number on this trip is not a valid mobile number.",
  "Open trip not found": "This trip is closed.",
};

/** Plain words for a send the server refused; its own text for anything unknown. */
export const sendRefused = (detail: string): string => SEND_REFUSED[detail] ?? detail;

const SEND_FAILED: Record<string, string> = {
  trip_closed: "the trip was closed first",
  tenant_inactive: "this account is switched off",
  bad_number: "the driver number is not a valid mobile number",
  expired: "it waited too long in the queue",
};

/** Why a queued send ended as failed. Provider codes are shown as they are, for support. */
export const sendFailure = (code: string | null | undefined): string =>
  code ? (SEND_FAILED[code] ?? `WhatsApp did not accept it (${code})`) : "unknown reason";
