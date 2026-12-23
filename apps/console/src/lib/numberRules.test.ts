import { describe, expect, it } from "vitest";

import { MOBILE_PATTERN, typedMobile, typedVehicle, validMobile, validVehicle, VEHICLE_PATTERN } from "./numberRules";

describe("mobile number", () => {
  it("takes digits only and never an eleventh", () => {
    expect(typedMobile("98765 43210")).toBe("9876543210");
    expect(typedMobile("98765432109")).toBe("9876543210");
    expect(typedMobile("98a7-6")).toBe("9876");
  });
  it("understands a pasted number with its code", () => {
    expect(typedMobile("919876543210")).toBe("9876543210");
    expect(typedMobile("09876543210")).toBe("9876543210");
    expect(typedMobile("+91 98765 43210")).toBe("+919876543210");
    expect(typedMobile("+91 98765 432109")).toBe("+919876543210");
    expect(typedMobile("+977 98123 45678")).toBe("+9779812345678");
  });
  it("knows a right number from a wrong one", () => {
    for (const ok of ["9876543210", "6000000001", "+919876543210", "+9779812345678"]) expect(validMobile(ok)).toBe(true);
    for (const bad of ["987654321", "5876543210", "0876543210", "+915876543210", "+9198765432101", "919876543210", ""]) expect(validMobile(bad)).toBe(false);
  });
  it("has a pattern a browser accepts", () => {
    expect(() => new RegExp(`^(?:${MOBILE_PATTERN})$`, "v")).not.toThrow();
    expect(() => new RegExp(`^(?:${VEHICLE_PATTERN})$`, "v")).not.toThrow();
  });
});

describe("vehicle number", () => {
  it("is typed in capitals without spaces", () => {
    expect(typedVehicle(" hr 55-ab 1234 ")).toBe("HR55AB1234");
    expect(typedVehicle("hr55abc12345678")).toBe("HR55ABC1234");
  });
  it("knows a right number from a wrong one", () => {
    for (const ok of ["HR55AB1234", "DL1CAB1234", "MH041234", "22BH1234AA", "TG07A0001"]) expect(validVehicle(ok)).toBe(true);
    for (const bad of ["X", "HR1", "HR55AB123", "XX55AB1234", "HR55AB12345", "22BH1234", "hr55ab1234", ""]) expect(validVehicle(bad)).toBe(false);
  });
});
