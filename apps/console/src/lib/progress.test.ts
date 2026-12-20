import { describe, expect, it } from "vitest";

import { duration, etaState, etaText, haltPlace, haltShapes, haltSpan, km, pointWhy, speedText, tripEnds, visitText } from "./progress";

const IST = "Asia/Kolkata";
const NOW = Date.parse("2026-12-12T08:00:00Z"); // 13:30 IST

describe("km", () => {
  it("keeps one decimal under 10 km and none above", () => {
    expect(km(0)).toBe("0 km");
    expect(km(3.44)).toBe("3.4 km");
    expect(km(9.96)).toBe("10 km");
    expect(km(128.4)).toBe("128 km");
    expect(km(1234.5)).toBe("1,235 km");
  });
  it("shows a dash for nothing", () => {
    expect(km(null)).toBe("–");
    expect(km(undefined)).toBe("–");
    expect(km(Number.NaN)).toBe("–");
  });
});

describe("duration", () => {
  it("reads minutes, hours and days the way a dispatcher says them", () => {
    expect(duration(0)).toBe("0 min");
    expect(duration(45)).toBe("45 min");
    expect(duration(60)).toBe("1 h");
    expect(duration(125)).toBe("2 h 5 min");
    expect(duration(24 * 60)).toBe("1 d");
    expect(duration(27 * 60 + 40)).toBe("1 d 3 h");
  });
  it("never shows a negative or broken value", () => {
    expect(duration(-5)).toBe("0 min");
    expect(duration(null)).toBe("–");
    expect(duration(Number.NaN)).toBe("–");
  });
});

describe("etaText", () => {
  it("says today or tomorrow in the viewer's time zone", () => {
    expect(etaText("2026-12-12T10:15:00Z", NOW, IST)).toBe("today 15:45");
    expect(etaText("2026-12-12T20:00:00Z", NOW, IST)).toBe("tomorrow 01:30");
  });
  it("names the day further out, and anything already past", () => {
    expect(etaText("2026-12-15T04:00:00Z", NOW, IST)).toBe("15 Dec 09:30");
    expect(etaText("2026-12-11T10:15:00Z", NOW, IST)).toBe("11 Dec 15:45");
  });
  it("shows a dash for nothing or rubbish", () => {
    expect(etaText(null, NOW, IST)).toBe("–");
    expect(etaText("not a date", NOW, IST)).toBe("–");
  });
});

describe("etaState", () => {
  const base = { status: "open", hasDestination: true, lastAt: "2026-12-12T07:58:00Z", remainingKm: 91, etaAt: "2026-12-12T11:00:00Z" };
  it("gives the ETA when there is one", () => {
    expect(etaState(base)).toEqual({ eta: "2026-12-12T11:00:00Z", why: null });
  });
  it("says why there is none, most important reason first", () => {
    expect(etaState({ ...base, status: "closed" }).why).toBe("Trip closed");
    expect(etaState({ ...base, hasDestination: false, remainingKm: null, etaAt: null }).why).toBe("No destination set");
    expect(etaState({ ...base, lastAt: null, remainingKm: null, etaAt: null }).why).toBe("No position yet");
    expect(etaState({ ...base, remainingKm: 0, etaAt: null }).why).toBe("Arrived");
    expect(etaState({ ...base, etaAt: null }).why).toBe("Position is stale");
  });
  it("a closed trip never shows an ETA even if one is sent", () => {
    expect(etaState({ ...base, status: "closed" }).eta).toBeNull();
  });
});

describe("halts", () => {
  it("names the place in plain words", () => {
    expect(haltPlace("origin")).toBe("At origin");
    expect(haltPlace("destination")).toBe("At destination");
    expect(haltPlace(null)).toBe("On the road");
    expect(haltPlace("somewhere-new")).toBe("On the road");
  });
  it("become map points, the open one marked", () => {
    const shapes = haltShapes([
      { id: 2, lat: 28.7, lon: 77.2, place: null, started_at: "2026-12-12T05:00:00Z", ended_at: null, minutes: 180 },
      { id: 1, lat: 28.6, lon: 77.1, place: "origin", started_at: "2026-12-12T01:00:00Z", ended_at: "2026-12-12T02:10:00Z", minutes: 70 },
    ]);
    expect(shapes.type).toBe("FeatureCollection");
    expect(shapes.features.map((f) => [f.geometry.coordinates, f.properties.open])).toEqual([
      [[77.2, 28.7], true],
      [[77.1, 28.6], false],
    ]);
    expect(haltShapes([]).features).toEqual([]);
  });
});

describe("haltSpan", () => {
  const open = { id: 1, lat: 28.6, lon: 77.2, place: null, started_at: "2026-12-12T05:00:00Z", ended_at: null, minutes: 361 };
  it("trusts the server while the position is fresh", () => {
    expect(haltSpan(open, "2026-12-12T11:00:00Z", false)).toEqual({ minutes: 361, atLeast: false });
  });
  it("counts an open halt only up to the last fix once the position is stale", () => {
    expect(haltSpan(open, "2026-12-12T06:00:00Z", true)).toEqual({ minutes: 60, atLeast: true });
    expect(haltSpan(open, "2026-12-12T04:00:00Z", true)).toEqual({ minutes: 0, atLeast: true });
    expect(haltSpan(open, null, true)).toEqual({ minutes: 361, atLeast: false });
  });
  it("leaves a finished halt alone", () => {
    const done = { ...open, ended_at: "2026-12-12T06:10:00Z", minutes: 70 };
    expect(haltSpan(done, "2026-12-12T06:00:00Z", true)).toEqual({ minutes: 70, atLeast: false });
  });
});

describe("start and end of a trip", () => {
  const at = (lat: number, lon: number) => ({ lat, lon, at: "2026-12-12T08:00:00Z", source: "app" });

  it("puts only the known ends on the map, lon first", () => {
    expect(tripEnds({ start_point: null, end_point: null }).features).toEqual([]);
    const { features } = tripEnds({ start_point: at(29, 76), end_point: at(28, 77) });
    expect(features.map((f) => [f.properties.which, f.geometry.coordinates])).toEqual([["start", [76, 29]], ["end", [77, 28]]]);
  });

  it("says why an end is missing", () => {
    expect(pointWhy("start", "open")).toBe("No location yet");
    expect(pointWhy("end", "open")).toBe("Trip is still open");
    expect(pointWhy("end", "closed")).toBe("Not recorded");
  });
});

describe("speedText", () => {
  it("shows a live speed only", () => {
    expect(speedText(46.4, false)).toBe("46 km/h");
    expect(speedText(0, false)).toBe("Standing");
    expect(speedText(46, true)).toBe("–");
    expect(speedText(null, false)).toBe("–");
  });
});

describe("visitText", () => {
  const at = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 12, h, m)).toISOString();

  it("gives the time spent once the truck has left", () => {
    expect(visitText({ arrived: at(4), left: at(6, 30), open: true, lastAt: at(9) })).toBe("2 h 30 min");
  });

  it("counts to the last fix while it is still there", () => {
    expect(visitText({ arrived: at(4), left: null, open: true, lastAt: at(5) })).toBe("1 h, still there");
    expect(visitText({ arrived: at(4), left: null, open: false, lastAt: at(5) })).toBe("1 h, there at close");
  });

  it("says when it was never there", () => {
    expect(visitText({ arrived: null, left: null, open: true, lastAt: at(5) })).toBe("Not there yet");
    expect(visitText({ arrived: null, left: null, open: false, lastAt: null })).toBe("Not seen there");
  });
});
