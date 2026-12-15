/** Small sums behind the tenant page's header and tiles. */

export function initials(name: string): string {
  const words = name.split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, "")).filter(Boolean);
  const [first, second] = words;
  if (!first) return "?";
  return (second ? first.charAt(0) + second.charAt(0) : first.slice(0, 2)).toUpperCase();
}

export const share = (part: number, whole: number): number => (whole > 0 ? Math.min(1, Math.max(0, part / whole)) : 0);

export type PingMood = "none" | "busier" | "quieter" | "usual";

/** The last 24 hours against the 30-day daily average. `today` and `usual` are bar lengths, 0 to 1. */
export function pingPulse(last24h: number, last30d: number): { average: number; today: number; usual: number; mood: PingMood } {
  const raw = last30d / 30;
  const top = Math.max(last24h, raw);
  const mood: PingMood = top === 0 ? "none" : last24h > raw * 1.2 ? "busier" : last24h < raw * 0.8 ? "quieter" : "usual";
  return { average: raw >= 10 ? Math.round(raw) : Math.round(raw * 10) / 10, today: share(last24h, top), usual: share(raw, top), mood };
}
