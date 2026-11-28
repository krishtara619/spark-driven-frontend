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
