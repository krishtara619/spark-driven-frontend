import { describe, expect, it } from "vitest";

import { grantState, nearbyError, waLink } from "./nearbyGrant";
import { ApiError } from "./api";

describe("grantState", () => {
  it("an owner has it by role, whatever the mark", () => {
    expect(grantState({ role: "owner", transporter_nearby: null })).toBe("owner");
    expect(grantState({ role: "owner", transporter_nearby: "company" })).toBe("owner");
  });
  it("a platform mark wins over the role", () => {
    expect(grantState({ role: "owner", transporter_nearby: "platform" })).toBe("platform");
    expect(grantState({ role: "viewer", transporter_nearby: "platform" })).toBe("platform");
  });
  it("everybody else is on or off", () => {
    expect(grantState({ role: "operator", transporter_nearby: "company" })).toBe("company");
    expect(grantState({ role: "viewer", transporter_nearby: null })).toBe("none");
    expect(grantState({ role: "viewer" })).toBe("none");
    expect(grantState({ role: "viewer", transporter_nearby: "odd" })).toBe("none");
  });
});

describe("waLink", () => {
  it("keeps only the digits", () => {
    expect(waLink("+91 98111-00001")).toBe("https://wa.me/919811100001");
  });
});

describe("nearbyError", () => {
  it("puts the refusals in plain words", () => {
    expect(nearbyError(new ApiError(403, "nearby_not_allowed"))?.message).toMatch(/permission/i);
    expect(nearbyError(new ApiError(403, "nearby_not_enabled"))?.message).toMatch(/company/i);
    expect(nearbyError(new ApiError(409, "granted_by_platform"))?.message).toMatch(/Spark/);
    expect(nearbyError(new ApiError(429, "Rate limit exceeded"))?.message).toMatch(/minute/);
    expect(nearbyError(new ApiError(500, "boom"))?.message).toBe("boom");
    expect(nearbyError(null)).toBeNull();
  });
});
