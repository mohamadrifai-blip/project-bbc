import { describe, expect, it } from "vitest";
import { canReadCommercial, navFor } from "@/lib/auth/permissions";

const labels = (roles: Parameters<typeof navFor>[0]) => navFor(roles).flatMap((g) => g.items.map((i) => i.label));

describe("navigation by role", () => {
  const common = ["Home", "Notifications", "Requirements", "Projects", "Activities", "Action items", "Vendors", "Products", "Locations"];
  const commercial = ["Home", "Notifications", "Requirements", "Purchase requests", "Purchase orders", "Projects", "Activities", "Action items",
    "Invoices", "Payments", "Vendors", "Products", "Locations"];
  const tracking = ["Home", "Notifications", "Requirements", "Purchase orders", ...common.slice(3)];
  it("shows a user with no role only Home and Notifications", () => {
    expect(labels([])).toEqual(["Home", "Notifications"]);
  });
  it("shows the admin every settings page", () => {
    expect(labels(["admin"])).toEqual([...commercial, "Users & roles", "Companies", "Lists", "Audit log"]);
  });
  it("shows the approver the audit log only", () => {
    expect(labels(["approver"])).toEqual([...commercial, "Audit log"]);
  });
  it("hides purchase requests from non-commercial roles", () => {
    expect(labels(["project"])).toEqual(tracking);
    expect(labels(["rnd"])).toEqual(common);
  });
  it("combines roles", () => {
    expect(labels(["warehouse", "approver"])).toContain("Audit log");
  });
});

describe("commercial access (D-26, D-28)", () => {
  it.each([
    ["procurement", true],
    ["approver", true],
    ["admin", true],
    ["project", false],
    ["warehouse", false],
    ["rnd", false],
  ] as const)("%s → %s", (role, expected) => {
    expect(canReadCommercial([role])).toBe(expected);
  });
});
