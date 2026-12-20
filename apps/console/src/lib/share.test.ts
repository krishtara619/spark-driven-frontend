import { describe, expect, it } from "vitest";

import { headline } from "./share";

const position = { lat: 28, lon: 77, at: "2026-12-20T06:00:00Z" };
const trip = { status: "open", position, stale: false, arrived_at: null, left_at: null };

describe("headline", () => {
  it("says where the load is, the closed trip first", () => {
    expect(headline(trip).title).toBe("On the way");
    expect(headline({ ...trip, position: null }).title).toBe("Waiting for the first location");
    expect(headline({ ...trip, stale: true }).tone).toBe("waiting");
    expect(headline({ ...trip, stale: true, arrived_at: position.at }).title).toBe("Arrived");
    expect(headline({ ...trip, arrived_at: position.at, left_at: position.at }).title).toContain("left");
    expect(headline({ ...trip, status: "closed", position: null }).title).toBe("Trip finished");
  });
});
