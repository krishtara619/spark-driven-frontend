import { describe, expect, it } from "vitest";

import { decodePolyline, nearest, pingText, plan, roadText } from "./journey";

const O = { lat: 24.5773, lon: 80.8272, radius_m: 500, label: "SATNA SATNA" };
const D = { lat: 18.6151, lon: 79.3744, radius_m: 500, label: "PEDDAPALLI" };

describe("decodePolyline", () => {
  it("reads Google's own example as [lon, lat]", () => {
    const line = decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@");
    expect(line).toHaveLength(3);
    [[-120.2, 38.5], [-120.95, 40.7], [-126.453, 43.252]].forEach(([lon, lat], i) => {
      expect(line[i]?.[0]).toBeCloseTo(lon as number, 5);
      expect(line[i]?.[1]).toBeCloseTo(lat as number, 5);
    });
  });

  it("gives nothing for an empty or broken line", () => {
    expect(decodePolyline("")).toEqual([]);
    expect(decodePolyline("_p~iF")).toEqual([]);
    expect(decodePolyline("_p~iF~ps|U_ulL")).toHaveLength(1);
  });

  it("drops points that are not on the earth", () => {
    expect(decodePolyline("_gjaR_gjaR")).toEqual([]);
  });
});

describe("plan", () => {
  it("is the road when the service gave one", () => {
    const p = plan({ origin: O, destination: D }, { polyline: "_p~iF~ps|U_ulLnnqC_mqNvxq`@", km: 845, minutes: 960 });
    expect(p.road).toBe(true);
    expect(p.line).toHaveLength(3);
  });

  it("is a straight line without a road, or when the road cannot be read", () => {
    const straight = { road: false, line: [[80.8272, 24.5773], [79.3744, 18.6151]] };
    expect(plan({ origin: O, destination: D }, null)).toEqual(straight);
    expect(plan({ origin: O, destination: D }, undefined)).toEqual(straight);
    expect(plan({ origin: O, destination: D }, { polyline: "_p~iF", km: 1, minutes: 1 })).toEqual(straight);
  });

  it("starts where the truck started when there is no loading place", () => {
    const start = { lat: 28.6, lon: 77.2, at: "2026-12-26T08:00:00Z", source: "app", accuracy_m: 5 };
    expect(plan({ origin: null, start_point: start, destination: D }, null).line).toEqual([[77.2, 28.6], [79.3744, 18.6151]]);
  });

  it("is nothing without both ends", () => {
    expect(plan({ origin: O, destination: null }, null)).toEqual({ road: false, line: [] });
    expect(plan({ origin: null, destination: D }, null)).toEqual({ road: false, line: [] });
    expect(plan({}, { polyline: "_p~iF~ps|U_ulLnnqC_mqNvxq`@", km: 1, minutes: 1 })).toEqual({ road: false, line: [] });
  });
});

describe("pingText", () => {
  it("is the line FreightTiger copies", () => {
    expect(pingText({ address: "SATNA SATNA", lat: 24.6954445, lon: 80.7770348 })).toBe(
      "Address : SATNA SATNA | Latitude : 24.6954445 | Longitude : 80.7770348",
    );
  });

  it("says when the address is not known and keeps at most seven decimals", () => {
    expect(pingText({ address: null, lat: 22.637821234567, lon: 86.38192 })).toBe(
      "Address : Not available | Latitude : 22.6378212 | Longitude : 86.38192",
    );
    expect(pingText({ address: "  ", lat: 22, lon: 86 })).toBe("Address : Not available | Latitude : 22 | Longitude : 86");
  });
});

describe("nearest", () => {
  const fixes = [
    { lat: 22.64, lon: 86.38, at: "a" },
    { lat: 22.7, lon: 86.5, at: "b" },
    { lat: 23.1, lon: 87.0, at: "c" },
  ];

  it("picks the closest one", () => {
    expect(nearest(fixes, [86.49, 22.71])?.at).toBe("b");
    expect(nearest(fixes, [90, 25])?.at).toBe("c");
  });

  it("is nothing for an empty list", () => {
    expect(nearest([], [86, 22])).toBeNull();
  });
});

describe("roadText", () => {
  it("says how far and how long", () => {
    expect(roadText({ polyline: "x", km: 844.87, minutes: 960 })).toBe("845 km by road, about 16 h");
    expect(roadText({ polyline: "x", km: 34.2, minutes: 28 })).toBe("34 km by road, about 28 min");
    expect(roadText({ polyline: "x", km: 120, minutes: 150 })).toBe("120 km by road, about 2 h 30 min");
  });
});
