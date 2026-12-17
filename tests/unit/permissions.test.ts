import { describe, expect, it } from "vitest";
import { canReadCommercial, navFor } from "@/lib/auth/permissions";

const labels = (roles: Parameters<typeof navFor>[0]) => navFor(roles).flatMap((g) => g.items.map((i) => i.label));

describe("navigation by role", () => {
  const work = ["Projects", "Activities", "Action items"];
  const inventory = ["Stock on hand", "Stock movements", "Assets"];
  const withLicenses = [...inventory, "Licenses"];
  const logistics = ["Shipments", "Receiving"];
  const master = ["Vendors", "Products", "Locations"];
  const common = ["Needs you", "Notifications", "Requirements", ...work, ...withLicenses, "Reports", ...master];
  const commercial = ["Needs you", "Management overview", "Notifications", "Requirements", "Purchase requests", "Purchase orders", ...work, ...logistics,
    ...withLicenses, "NDAs", "Invoices", "Payments", "Reports", ...master];
  const tracking = ["Needs you", "Notifications", "Requirements", "Purchase orders", ...work, ...logistics, ...inventory, "Reports", ...master];
  it("shows a user with no role only Home and Notifications", () => {
    expect(labels([])).toEqual(["Needs you", "Notifications"]);
  });
  it("shows the admin every settings page", () => {
    expect(labels(["admin"])).toEqual([...commercial, "Users & roles", "Companies", "Lists", "Audit log"]);
  });
  it("shows the approver the audit log only", () => {
    expect(labels(["approver"])).toEqual([...commercial, "Audit log"]);
  });
  it("hides purchase requests from non-commercial roles, logistics from R&D and Developer, and licenses from Warehouse", () => {
    expect(labels(["project"])).toEqual(tracking.toSpliced(tracking.indexOf("Assets") + 1, 0, "Licenses"));
    expect(labels(["warehouse"])).toEqual(tracking);
    expect(labels(["rnd"])).toEqual(common);
  });
  it("shows Legal the NDA register on top of the common pages", () => {
    expect(labels(["legal"])).toEqual(["Needs you", "Notifications", "Requirements", ...work, ...inventory, "NDAs", "Reports", ...master]);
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
