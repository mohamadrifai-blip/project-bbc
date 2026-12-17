import { describe, expect, it } from "vitest";
import { ndaDateProblem, ndaExpiry } from "@/lib/ndas";

const today = "2026-12-17";

describe("NDA expiry", () => {
  it.each([
    [{ status: "draft", expiry_date: "2027-01-01" }, null, null],
    [{ status: "terminated", expiry_date: "2027-01-01" }, null, null],
    [{ status: "signed", expiry_date: null }, "no_expiry", null],
    [{ status: "signed", expiry_date: "2026-12-16" }, "expired", -1],
    [{ status: "signed", expiry_date: "2026-12-17" }, "expiring_30", 0],
    [{ status: "signed", expiry_date: "2027-02-15" }, "expiring_60", 60],
    [{ status: "signed", expiry_date: "2027-03-17" }, "expiring_90", 90],
    [{ status: "signed", expiry_date: "2027-03-18" }, "active", 91],
  ])("%o → %s", (nda, state, days) => {
    expect(ndaExpiry(nda, today)).toEqual({ state, days });
  });
});

describe("NDA date rules", () => {
  const base = { status: "draft", signed_date: null, effective_date: null, expiry_date: null, termination_date: null };
  it("accepts a draft without dates", () => {
    expect(ndaDateProblem(base)).toBeNull();
  });
  it("needs signing and effective dates once signed", () => {
    expect(ndaDateProblem({ ...base, status: "signed", signed_date: today })).toMatch(/signing date and effective date/);
  });
  it("needs a termination date when terminated", () => {
    expect(ndaDateProblem({ ...base, status: "terminated", signed_date: today, effective_date: today })).toMatch(/termination date/);
  });
  it("keeps the expiry after the effective date", () => {
    expect(ndaDateProblem({ ...base, effective_date: today, expiry_date: today })).toMatch(/after the effective date/);
  });
});
