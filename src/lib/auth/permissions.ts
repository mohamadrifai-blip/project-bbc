export const ROLES = [
  "admin",
  "procurement",
  "rnd",
  "developer",
  "project",
  "shipping",
  "warehouse",
  "approver",
] as const;
export type Role = (typeof ROLES)[number];

/** Roles that may read cost (D-26, D-28). Mirrors app.can_read_commercial(). */
export const COMMERCIAL_READ_ROLES: readonly Role[] = ["procurement", "approver", "admin"];

export type NavItem = { href: string; label: string; roles: readonly Role[] | "all" };
export type NavGroup = { label: string | null; items: NavItem[] };

/**
 * Navigation, filtered by role. This is convenience only: every page also checks
 * the role on the server and the database enforces RLS (RLS_PERMISSION_MATRIX §1).
 */
export const NAV: NavGroup[] = [
  {
    label: null,
    items: [
      { href: "/", label: "Home", roles: "all" },
      { href: "/notifications", label: "Notifications", roles: "all" },
    ],
  },
  {
    label: "Settings",
    items: [
      { href: "/settings/users", label: "Users & roles", roles: ["admin"] },
      { href: "/settings/companies", label: "Companies", roles: ["admin"] },
      { href: "/settings/lists", label: "Lists", roles: ["admin"] },
      { href: "/settings/audit-log", label: "Audit log", roles: ["admin", "approver"] },
    ],
  },
];

export function hasAnyRole(userRoles: readonly Role[], allowed: readonly Role[] | "all") {
  return allowed === "all" || allowed.some((r) => userRoles.includes(r));
}

export function navFor(userRoles: readonly Role[]): NavGroup[] {
  return NAV.map((g) => ({ ...g, items: g.items.filter((i) => hasAnyRole(userRoles, i.roles)) })).filter(
    (g) => g.items.length > 0,
  );
}

export function canReadCommercial(userRoles: readonly Role[]) {
  return hasAnyRole(userRoles, COMMERCIAL_READ_ROLES);
}
