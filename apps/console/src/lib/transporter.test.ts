import { describe, expect, it } from "vitest";

import { ApiError } from "./api";
import { companiesToChoose, existingTransporterId, isOtp, transporterError } from "./transporter";

const choose = new ApiError(409, "choose_company", {
  detail: { code: "choose_company", companies: [{ slug: "acme", name: "Acme Logistics" }, { slug: "beta", name: "Beta Cargo" }] },
});

describe("companiesToChoose", () => {
  it("lists the companies of a number registered with several", () => {
    expect(companiesToChoose(choose)?.map((c) => c.slug)).toEqual(["acme", "beta"]);
  });
  it("is null for any other answer", () => {
    expect(companiesToChoose(new ApiError(401, "bad_login"))).toBeNull();
    expect(companiesToChoose(new ApiError(409, "x", { detail: { code: "transporter_exists", transporter_id: 3 } }))).toBeNull();
    expect(companiesToChoose(new Error("offline"))).toBeNull();
    expect(companiesToChoose(null)).toBeNull();
  });
});

describe("existingTransporterId", () => {
  it("reads the id from a duplicate refusal", () => {
    expect(existingTransporterId(new ApiError(409, "x", { detail: { code: "transporter_exists", transporter_id: 7 } }))).toBe(7);
    expect(existingTransporterId(new ApiError(409, "x", { detail: { code: "transporter_exists", transporter_id: null } }))).toBeNull();
    expect(existingTransporterId(choose)).toBeNull();
  });
});

describe("transporterError", () => {
  it("puts server codes in plain words", () => {
    expect(transporterError(new ApiError(401, "bad_login"))?.message).toMatch(/wrong/);
    expect(transporterError(new ApiError(503, "whatsapp_not_configured"))?.message).toMatch(/password/);
    expect(transporterError(new ApiError(403, "wrong_password"))?.message).toMatch(/current password/);
    expect(transporterError(new ApiError(422, "bad_number"))?.message).toMatch(/mobile number/);
    expect(transporterError(choose)?.message).toMatch(/more than one company/);
    expect(transporterError(new ApiError(409, "x", { detail: { code: "driver_exists" } }))?.message).toMatch(/already registered as a driver/);
  });
  it("explains a rate limit and a validation refusal", () => {
    expect(transporterError(new ApiError(429, "Rate limit exceeded"))?.message).toMatch(/Wait a minute/);
    expect(transporterError(new ApiError(422, "String should have at least 12 characters"))?.message).toMatch(/12 characters/);
  });
  it("passes unknown text through and is null for no error", () => {
    expect(transporterError(new ApiError(500, "boom"))?.message).toBe("boom");
    expect(transporterError(new Error("offline"))?.message).toBe("offline");
    expect(transporterError(null)).toBeNull();
  });
});

describe("isOtp", () => {
  it("accepts exactly six digits", () => {
    expect(isOtp("123456")).toBe(true);
    expect(isOtp("12345")).toBe(false);
    expect(isOtp("12345a")).toBe(false);
    expect(isOtp(" 123456")).toBe(false);
  });
});
