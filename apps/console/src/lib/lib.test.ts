import { describe, expect, it } from "vitest";

import { isLive, timeAgo, tripLive, whatsappUrl } from "./format";
import { bounds, circle } from "./geo";

const NOW = Date.parse("2026-11-28T10:00:00Z");

describe("format", () => {
  it("timeAgo reads like a dispatcher talks", () => {
    expect(timeAgo(null, NOW)).toBe("never");
    expect(timeAgo("2026-11-28T09:59:30Z", NOW)).toBe("just now");
    expect(timeAgo("2026-11-28T09:45:00Z", NOW)).toBe("15 min ago");
    expect(timeAgo("2026-11-28T07:00:00Z", NOW)).toBe("3 h ago");
  });
  it("live means a fix inside 10 minutes", () => {
    expect(isLive("2026-11-28T09:55:00Z", NOW)).toBe(true);
    expect(isLive("2026-11-28T09:40:00Z", NOW)).toBe(false);
    expect(isLive(null, NOW)).toBe(false);
  });
  it("a closed trip is never live", () => {
    expect(tripLive({ status: "open", last_seen_at: "2026-11-28T09:58:00Z" }, NOW)).toBe(true);
    expect(tripLive({ status: "closed", last_seen_at: "2026-11-28T09:58:00Z" }, NOW)).toBe(false);
  });
  it("whatsapp links add India's code to a 10-digit mobile", () => {
    expect(whatsappUrl("98765 43210", "hi")).toBe("https://wa.me/919876543210?text=hi");
    expect(whatsappUrl("+44 7700 900123", "a b")).toBe("https://wa.me/447700900123?text=a%20b");
  });
});

describe("geo", () => {
  it("circle is closed and roughly the right size", () => {
    const ring = circle(22.57, 88.36, 1000);
    expect(ring[0]).toEqual(ring[ring.length - 1]);
    const b = bounds(ring)!;
    expect((b[1][1] - b[0][1]) * 111_000).toBeGreaterThan(1990);
    expect((b[1][1] - b[0][1]) * 111_000).toBeLessThan(2010);
  });
  it("bounds of nothing is null", () => expect(bounds([])).toBeNull());
});
