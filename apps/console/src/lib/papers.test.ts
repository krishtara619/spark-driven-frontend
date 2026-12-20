import { describe, expect, it } from "vitest";

import { fieldName, invoiceRows, paperRows, papersBody } from "./papers";

describe("paperwork", () => {
  it("shows only what was filled in, zero and No included", () => {
    expect(paperRows(null)).toEqual([]);
    expect(paperRows({ driver_name: "Ravi", lr_number: null, is_round_trip: false, net_weight: 0 })).toEqual([
      ["Driver name", "Ravi"],
      ["Round trip", "No"],
      ["Net weight", "0"],
    ]);
  });

  it("joins a party and puts the currency before the value", () => {
    const rows = Object.fromEntries(paperRows({ consignee: { name: "Asha", code: "A1" }, freight_value: 52000, currency: "INR", custom: { soNumber: "SO-1" } }));
    expect(rows).toEqual({ Consignee: "Asha · A1", "Freight value": "INR 52,000", "So number": "SO-1" });
  });

  it("names free fields readably", () => {
    expect(["unloading_pincode", "ewayBillNo", "gate"].map(fieldName)).toEqual(["Unloading pincode", "Eway bill no", "Gate"]);
  });

  it("lists invoices with their numbers", () => {
    expect(invoiceRows({ invoices: [{ invoice_number: "INV-1", po_number: "P9", value: 10 }, { so_number: "S1" }] })).toEqual([
      { title: "INV-1", parts: "PO P9 · 10" },
      { title: "No invoice number", parts: "SO S1" },
    ]);
  });

  it("sends nothing for an empty form", () => {
    expect(papersBody({ driver_name: " ", lr_number: "", consignee: "", invoice_number: "" })).toBeNull();
    expect(papersBody({ driver_name: " Ravi ", lr_number: "", consignee: "Asha", invoice_number: "I1" })).toEqual({
      driver_name: "Ravi",
      consignee: { name: "Asha" },
      invoices: [{ invoice_number: "I1" }],
    });
  });
});
