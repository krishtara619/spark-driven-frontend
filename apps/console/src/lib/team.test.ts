import { describe, expect, it } from "vitest";

import { ApiError } from "./api";
import { canEditAccess, passwordProblem, ROLES, roleHint, teamError } from "./team";

describe("teamError", () => {
  it("puts server codes in plain words", () => {
    expect(teamError(new ApiError(409, "email_taken"))?.message).toMatch(/already has a Spark login/);
    expect(teamError(new ApiError(409, "user_limit"))?.message).toMatch(/limit of active users/);
    expect(teamError(new ApiError(409, "not_yourself"))?.message).toMatch(/your own/);
    expect(teamError(new ApiError(409, "last_owner"))?.message).toMatch(/at least one active owner/);
    expect(teamError(new ApiError(403, "wrong_password"))?.message).toBe("The current password is wrong.");
    expect(teamError(new ApiError(429, "Rate limit exceeded"))?.message).toMatch(/Too many attempts/);
  });
  it("says what a rejected form most likely got wrong", () => {
    expect(teamError(new ApiError(422, "Unprocessable Entity"))?.message).toMatch(/Check the email/);
  });
  it("passes anything else through and stays quiet when there is nothing", () => {
    expect(teamError(new ApiError(403, "Only a platform admin can change a platform admin"))?.message).toBe(
      "Only a platform admin can change a platform admin",
    );
    expect(teamError(new Error("offline"))?.message).toBe("offline");
    expect(teamError(null)).toBeNull();
  });
});

describe("passwordProblem", () => {
  it("wants 12 characters", () => {
    expect(passwordProblem("")).toBeNull();
    expect(passwordProblem("short")).toMatch(/at least 12/);
    expect(passwordProblem("twelve-chars")).toBeNull();
  });
  it("wants the two entries to match and the new one to differ from the old", () => {
    expect(passwordProblem("twelve-chars", { confirm: "twelve-charz" })).toMatch(/do not match/);
    expect(passwordProblem("twelve-chars", { confirm: "" })).toBeNull();
    expect(passwordProblem("twelve-chars", { confirm: "twelve-chars", current: "twelve-chars" })).toMatch(/differ/);
    expect(passwordProblem("twelve-chars", { confirm: "twelve-chars", current: "old-password-1" })).toBeNull();
  });
});

describe("roles", () => {
  it("every role has a one-line meaning", () => {
    expect(ROLES).toEqual(["owner", "operator", "viewer"]);
    for (const r of ROLES) expect(roleHint(r).length).toBeGreaterThan(10);
  });
  it("access can be edited for others, never for yourself", () => {
    expect(canEditAccess({ id: 2 }, 1)).toBe(true);
    expect(canEditAccess({ id: 1 }, 1)).toBe(false);
    expect(canEditAccess({ id: 2 }, undefined)).toBe(false);
  });
});
