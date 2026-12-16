import { describe, expect, it } from "vitest";
import { REPORTS, reportsFor, toCsv, type ReportResult } from "@/lib/reports";

describe("reports by role (matrix row 27)", () => {
  const ids = (roles: Parameters<typeof reportsFor>[0]) => reportsFor(roles).map((r) => r.id);
  it("gives commercial roles all ten", () => {
    expect(REPORTS).toHaveLength(10);
    for (const role of ["admin", "procurement", "approver"] as const) expect(ids([role])).toHaveLength(10);
  });
  it("limits the operational roles", () => {
    expect(ids(["rnd"])).toEqual(["inventory", "assets", "licenses"]);
    expect(ids(["developer"])).toEqual(["inventory", "assets", "licenses"]);
    expect(ids(["project"])).toEqual(["inventory", "assets", "licenses", "projects"]);
    expect(ids(["shipping"])).toEqual(["inventory", "projects"]);
    expect(ids(["warehouse"])).toEqual(["inventory", "movements", "assets"]);
  });
});

describe("CSV export", () => {
  const result: ReportResult = {
    columns: [{ key: "ref", label: "Reference" }, { key: "currency", label: "Currency" }, { key: "amount", label: "Amount", kind: "money" }],
    rows: [
      { ref: "PO-1", currency: "USD", amount: 10.5 },
      { ref: '=HYPERLINK("x")', currency: "USD", amount: 1 },
      { ref: "Line, with comma", currency: "IDR", amount: 5000 },
    ],
    totals: [{ currency: "IDR", values: { amount: 5000 } }, { currency: "USD", values: { amount: 11.5 } }],
  };
  const csv = toCsv("Purchase orders", "Committed", "Vendor: Acme", "16 Dec 2026, 09:00", result).split("\r\n");
  it("starts with the report, measure, filters and time", () => {
    expect(csv.slice(0, 4)).toEqual(["Report: Purchase orders", "Measure: Committed", "Filters: Vendor: Acme", '"Generated: 16 Dec 2026, 09:00"']);
  });
  it("quotes commas and neutralises formulas", () => {
    expect(csv).toContain('"Line, with comma",IDR,5000');
    expect(csv).toContain(`"'=HYPERLINK(""x"")",USD,1`);
  });
  it("ends with one total per currency", () => {
    expect(csv.slice(-3)).toEqual(["Total IDR,IDR,5000", "Total USD,USD,11.5", ""]);
  });
});
