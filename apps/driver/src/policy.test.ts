import { describe, expect, it } from "vitest";

import { FixBuffer } from "./buffer";
import { afterSend, worthKeeping } from "./policy";

class MemStore {
  data = new Map<string, string>();
  getItem = (k: string) => this.data.get(k) ?? null;
  setItem = (k: string, v: string) => void this.data.set(k, v);
  removeItem = (k: string) => void this.data.delete(k);
}

const fix = (sec: number, lat = 26.14) => ({ lat, lon: 91.73, at: new Date(sec * 1000).toISOString() });

describe("afterSend", () => {
  it("202 is sent; 410 finished; 401 expired", () => {
    expect(afterSend(202, null, 0)).toEqual({ kind: "sent" });
    expect(afterSend(410, null, 0)).toEqual({ kind: "stop", reason: "finished" });
    expect(afterSend(401, null, 0)).toEqual({ kind: "stop", reason: "expired" });
  });
  it("honours Retry-After on 429 and 503", () => {
    expect(afterSend(429, "17", 0)).toEqual({ kind: "wait", ms: 17_000 });
    expect(afterSend(503, "5", 3)).toEqual({ kind: "wait", ms: 5_000 });
  });
  it("backs off exponentially, capped at a minute, when offline", () => {
    expect(afterSend(0, null, 0)).toEqual({ kind: "wait", ms: 5_000 });
    expect(afterSend(0, null, 2)).toEqual({ kind: "wait", ms: 20_000 });
    expect(afterSend(500, null, 10)).toEqual({ kind: "wait", ms: 60_000 });
  });
});

describe("worthKeeping", () => {
  it("drops GPS ticks of a parked truck, keeps movement and the 10 s heartbeat", () => {
    expect(worthKeeping(undefined, fix(0))).toBe(true);
    expect(worthKeeping(fix(0), fix(3))).toBe(false);
    expect(worthKeeping(fix(0), fix(3, 26.141))).toBe(true);
    expect(worthKeeping(fix(0), fix(10))).toBe(true);
  });
});

describe("FixBuffer", () => {
  it("survives a reload and drops only what was sent", () => {
    const store = new MemStore();
    const a = new FixBuffer(store, "k");
    [1, 2, 3].forEach((s) => a.push(fix(s)));
    const sent = a.peek(2);
    a.push(fix(4));
    a.drop(sent.length);
    const b = new FixBuffer(store, "k");
    expect(b.peek(10).map((f) => f.at)).toEqual([fix(3).at, fix(4).at]);
  });
  it("keeps the newest when full and ignores corrupt storage", () => {
    const store = new MemStore();
    const buf = new FixBuffer(store, "k", 3);
    [1, 2, 3, 4, 5].forEach((s) => buf.push(fix(s)));
    expect(buf.peek(5).map((f) => f.at)).toEqual([fix(3).at, fix(4).at, fix(5).at]);
    store.setItem("k", "{not json");
    expect(new FixBuffer(store, "k").size).toBe(0);
  });
});
