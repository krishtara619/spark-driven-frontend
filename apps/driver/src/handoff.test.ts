import { describe, expect, it } from "vitest";

import { appLink, appMissing, isAndroid } from "./handoff";

describe("handing over to the app", () => {
  it("is offered on Android only", () => {
    expect(isAndroid("Mozilla/5.0 (Linux; Android 15; V2514) Chrome/140 Mobile")).toBe(true);
    expect(isAndroid("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe(false);
  });
  it("opens the app and falls back to this page, without the token", () => {
    const link = appLink({ origin: "https://x.example", pathname: "/d/", hash: "#secret" } as Location);
    expect(link).toBe("intent://trip#Intent;scheme=sparkdriven;S.browser_fallback_url=https%3A%2F%2Fx.example%2Fd%2F%3Fapp%3Dno;end");
    expect(link).not.toContain("secret");
  });
  it("knows when the phone had no app", () => {
    expect(appMissing("?app=no")).toBe(true);
    expect(appMissing("")).toBe(false);
  });
});
