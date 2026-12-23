import { describe, expect, it } from "vitest";

import { ApiError } from "./api";
import { PHONE_ID, sendProblem, TEMPLATE, whatsappError } from "./whatsapp";

describe("sendProblem", () => {
  it("is nothing for a sent message", () => {
    expect(sendProblem(null)).toBeNull();
    expect(sendProblem(undefined)).toBeNull();
  });
  it("puts Meta's known codes in plain words", () => {
    expect(sendProblem("meta_190")).toMatch(/access token/);
    expect(sendProblem("meta_132001")).toMatch(/no template of that name/);
    expect(sendProblem("meta_131030")).toMatch(/allowed list/);
    expect(sendProblem("timeout")).toMatch(/did not answer/);
  });
  it("names an unknown code instead of hiding it", () => {
    expect(sendProblem("meta_999")).toBe("Meta refused the message (code 999).");
    expect(sendProblem("http_500")).toBe("Meta refused the message (http_500).");
  });
});

describe("whatsappError", () => {
  it("explains the server's refusals", () => {
    expect(whatsappError(null)).toBeNull();
    expect(whatsappError(new ApiError(422, "token_required"))?.message).toMatch(/none is saved/);
    expect(whatsappError(new ApiError(409, "not_saved"))?.message).toMatch(/Save the details first/);
    expect(whatsappError(new ApiError(422, "bad_number"))?.message).toMatch(/mobile number/);
    expect(whatsappError(new ApiError(422, "whatever"))?.message).toMatch(/digits only/);
    expect(whatsappError(new ApiError(429, "Rate limit exceeded"))?.message).toMatch(/Wait a minute/);
    expect(whatsappError(new Error("offline"))?.message).toBe("offline");
  });
});

describe("the field rules match the server's", () => {
  it("phone number id is digits only", () => {
    expect(PHONE_ID.test("106540352242922")).toBe(true);
    for (const bad of ["1065/../me", "10 65", "abc", "1234"]) expect(PHONE_ID.test(bad)).toBe(false);
  });
  it("template names are small letters, digits and underscores", () => {
    expect(TEMPLATE.test("isoch_login_code")).toBe(true);
    for (const bad of ["Login Code", "x/y", ""]) expect(TEMPLATE.test(bad)).toBe(false);
  });
});

describe("templates", () => {
  it("puts Meta's status in plain words", async () => {
    const { templateState, templateError } = await import("./whatsapp");
    expect(templateState("approved")).toMatchObject({ label: "Approved", tone: "good" });
    expect(templateState("pending")).toMatchObject({ label: "Pending review", tone: "wait" });
    expect(templateState("rejected", "invalid_format").hint).toMatch(/format/);
    expect(templateState("rejected", "something_new").hint).toMatch(/rejected/);
    expect(templateState("missing")).toMatchObject({ label: "Not created", tone: "none" });
    expect(templateState("pending_deletion").label).toBe("pending deletion");
    expect(templateError(new ApiError(422, "business_account_required"))?.message).toMatch(/Business Account ID/);
    expect(templateError(new ApiError(502, "meta_368"))?.message).toBe("Meta refused it (code 368).");
    expect(templateError(null)).toBeNull();
  });
});
