import { describe, expect, it } from "vitest";

import { isLive, sendFailure, sendRefused, timeAgo, tripLive, whatsappUrl } from "./format";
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
  it("a refused send is explained in plain words, an unknown one is passed through", () => {
    expect(sendRefused("link_cooldown")).toMatch(/Wait two minutes/);
    expect(sendRefused("link_daily_cap")).toMatch(/too many times today/);
    expect(sendRefused("link_number_cap")).toMatch(/This phone has been sent/);
    expect(sendRefused("link_tenant_cap")).toMatch(/daily limit/);
    expect(sendRefused("bad_number")).toMatch(/not a valid mobile number/);
    expect(sendRefused("whatsapp_not_configured")).toMatch(/not set up/);
    expect(sendRefused("Open trip not found")).toBe("This trip is closed.");
    expect(sendRefused("Rate limit exceeded")).toBe("Rate limit exceeded");
  });
  it("a failed send says why, and keeps a provider code for support", () => {
    expect(sendFailure("trip_closed")).toBe("the trip was closed first");
    expect(sendFailure("expired")).toBe("it waited too long in the queue");
    expect(sendFailure("meta_131026")).toBe("WhatsApp did not accept it (meta_131026)");
    expect(sendFailure("timeout")).toBe("WhatsApp did not accept it (timeout)");
    expect(sendFailure(null)).toBe("unknown reason");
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
