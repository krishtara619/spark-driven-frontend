import { describe, expect, it } from "vitest";

import { ApiError } from "./api";
import { fileProblem, MAX_APK_MB, megabytes, releaseError } from "./releases";

describe("releaseError", () => {
  it("puts server codes in plain words", () => {
    expect(releaseError(new ApiError(422, "not_an_apk"))?.message).toMatch(/not an Android app file/);
    expect(releaseError(new ApiError(422, "wrong_app"))?.message).toMatch(/different app/);
    expect(releaseError(new ApiError(409, "version_not_higher"))?.message).toMatch(/appVersionCode/);
    expect(releaseError(new ApiError(413, "Body over 40960 KB"))?.message).toMatch(new RegExp(`${MAX_APK_MB} MB`));
  });
  it("passes anything else through and stays quiet when there is nothing", () => {
    expect(releaseError(new ApiError(403, "Forbidden"))?.message).toBe("Forbidden");
    expect(releaseError(null)).toBeNull();
  });
});

describe("fileProblem", () => {
  const file = (name: string, size: number) => ({ name, size });
  it("accepts an .apk within the limit", () => {
    expect(fileProblem(file("app-debug.apk", 4_000_000))).toBeNull();
    expect(fileProblem(file("APP.APK", 1))).toBeNull();
  });
  it("refuses other files, empty files and files over the limit before anything is sent", () => {
    expect(fileProblem(file("app.aab", 10))).toMatch(/\.apk/);
    expect(fileProblem(file("app.apk", 0))).toMatch(/empty/);
    expect(fileProblem(file("app.apk", MAX_APK_MB * 1024 * 1024 + 1))).toMatch(/larger than/);
    expect(fileProblem(null)).toMatch(/Choose/);
  });
});

describe("megabytes", () => {
  it("shows one decimal", () => {
    expect(megabytes(4_061_317)).toBe("3.9 MB");
    expect(megabytes(0)).toBe("0.0 MB");
  });
});
