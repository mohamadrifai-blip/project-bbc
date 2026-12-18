export const ROLES = [
  "admin",
  "procurement",
  "rnd",
  "developer",
  "project",
  "shipping",
  "warehouse",
  "approver",
  "legal",
] as const;
export type Role = (typeof ROLES)[number];

/** Roles that may read cost (D-26, D-28). Mirrors app.can_read_commercial(). */
export const COMMERCIAL_READ_ROLES: readonly Role[] = ["procurement", "approver", "admin"];

/** Roles that see purchase orders: commercial roles in full, the rest through po_tracking (matrix row 13). */
export const PO_TRACKING_ROLES: readonly Role[] = [...COMMERCIAL_READ_ROLES, "project", "shipping", "warehouse"];

/** Roles that see shipments and receipts (matrix rows 16–17). Mirrors app.can_read_logistics(). */
export const LOGISTICS_ROLES: readonly Role[] = PO_TRACKING_ROLES;

/** Roles that see licenses (matrix row 20). Mirrors app.can_read_licenses(). */
export const LICENSE_ROLES: readonly Role[] = ["admin", "procurement", "rnd", "developer", "project", "approver"];

/** Roles that see the NDA register and its files. Mirrors app.can_read_ndas(). */
export const NDA_ROLES: readonly Role[] = ["legal", "procurement", "approver", "admin"];

/** Roles that see Technology Development. Mirrors the role part of app.can_read_initiative(). */
export const DEV_ROLES: readonly Role[] = ["project", "rnd", "developer", "procurement", "approver", "admin"];

/** Roles with the Management overview (matrix row 26). */
export const OVERVIEW_ROLES: readonly Role[] = COMMERCIAL_READ_ROLES;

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
      { href: "/", label: "Needs you", roles: "all" },
      { href: "/overview", label: "Management overview", roles: OVERVIEW_ROLES },
      { href: "/notifications", label: "Notifications", roles: "all" },
    ],
  },
  {
    label: "Work",
    items: [
      { href: "/requirements", label: "Requirements", roles: ROLES },
      { href: "/purchase-requests", label: "Purchase requests", roles: COMMERCIAL_READ_ROLES },
      { href: "/purchase-orders", label: "Purchase orders", roles: PO_TRACKING_ROLES },
      { href: "/projects", label: "Projects", roles: ROLES },
      { href: "/activities", label: "Activities", roles: ROLES },
      { href: "/action-items", label: "Action items", roles: ROLES },
    ],
  },
  {
    label: "Development",
    items: [
      { href: "/development", label: "Overview", roles: DEV_ROLES },
      { href: "/development/initiatives", label: "Initiatives", roles: DEV_ROLES },
    ],
  },
  {
    label: "Logistics",
    items: [
      { href: "/shipments", label: "Shipments", roles: LOGISTICS_ROLES },
      { href: "/receiving", label: "Receiving", roles: LOGISTICS_ROLES },
    ],
  },
  {
    label: "Inventory",
    items: [
      { href: "/inventory", label: "Stock on hand", roles: ROLES },
      { href: "/inventory/movements", label: "Stock movements", roles: ROLES },
      { href: "/assets", label: "Assets", roles: ROLES },
      { href: "/licenses", label: "Licenses", roles: LICENSE_ROLES },
    ],
  },
  {
    label: "Legal",
    items: [{ href: "/ndas", label: "NDAs", roles: NDA_ROLES }],
  },
  {
    label: "Finance",
    items: [
      { href: "/invoices", label: "Invoices", roles: COMMERCIAL_READ_ROLES },
      { href: "/payments", label: "Payments", roles: COMMERCIAL_READ_ROLES },
    ],
  },
  {
    label: "Reports",
    items: [{ href: "/reports", label: "Reports", roles: ROLES }],
  },
  {
    label: "Master data",
    items: [
      { href: "/vendors", label: "Vendors", roles: ROLES },
      { href: "/products", label: "Products", roles: ROLES },
      { href: "/locations", label: "Locations", roles: ROLES },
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

/** Who maintains which records (mirrors the RLS policies; the database is the real guard). */
export const CAN = {
  manageVendors: ["procurement"],
  manageProducts: ["procurement", "warehouse"],
  manageLocations: ["admin", "warehouse"],
  createProjects: ["procurement"],
  manageShipments: ["procurement", "shipping"],
  receiveGoods: ["warehouse"],
  acceptServices: ["procurement"],
  moveStock: ["warehouse"],
  reserveStock: ["warehouse", "procurement"],
  editAssets: ["warehouse", "procurement"],
  manageLicenses: ["procurement"],
  revealCredentials: ["procurement", "admin"],
  manageNdas: ["legal"],
  createInitiatives: ["project", "rnd", "developer"],
} as const satisfies Record<string, readonly Role[]>;

/** Mirrors app.can_upload_access_class() (RLS_PERMISSION_MATRIX §4). */
export const UPLOAD_CLASS_ROLES: Record<string, readonly Role[]> = {
  general: ROLES,
  technical: ["procurement", "rnd", "developer", "project"],
  commercial: ["procurement"],
  financial: ["procurement"],
  logistics: ["procurement", "shipping", "warehouse"],
  legal: ["legal"],
};

export function canReadCommercial(userRoles: readonly Role[]) {
  return hasAnyRole(userRoles, COMMERCIAL_READ_ROLES);
}
