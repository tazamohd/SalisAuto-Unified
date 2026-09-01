/** Domain types shared by the web app and the API. */

export type RoleId =
  | "owner"
  | "superadmin"
  | "manager"
  | "advisor"
  | "technician"
  | "qc"
  | "parts"
  | "accountant"
  | "hr"
  | "frontdesk"
  | "callcenter"
  | "procurement"
  | "supplier"
  | "customer";

/** Row-level data scope. Enforced in Postgres via RLS — see apps/api/prisma/rls.sql. */
export type DataScope = "platform" | "all" | "branch" | "own" | "self" | "external";

/** The 28 permission modules from handoff/RBAC.md. */
export type PermModule =
  | "dashboard"
  | "jobcards"
  | "appointments"
  | "estimates"
  | "customers"
  | "vehicles"
  | "inventory"
  | "procurement"
  | "invoices"
  | "payments"
  | "accounting"
  | "hr"
  | "technicians"
  | "crm"
  | "callcenter"
  | "reports"
  | "approvals"
  | "kiosk"
  | "execreports"
  | "portaltech"
  | "portalcustomer"
  | "portalsupplier"
  | "portalprocure"
  | "ai"
  | "admin"
  | "settings"
  | "audit"
  | "network";

/**
 * Actions are encoded as a string per cell, e.g. `"vcex"`.
 * `""` hides the module from the sidebar entirely.
 */
export type PermAction = "v" | "c" | "e" | "x" | "a";

export interface RoleDemoUser {
  name: string;
  ar: string;
  email: string;
}

export interface RoleDef {
  id: RoleId;
  label: string;
  ar: string;
  icon: string;
  demo: RoleDemoUser;
  scope: DataScope;
  /** Approval ceiling in SAR. `null` = unlimited, `0` = may not approve. */
  limit: number | null;
  color: string;
}

export interface FieldRule {
  field: string;
  ar: string;
  /** Roles that may NOT see this field. */
  hidden: string[];
}

export interface SodPair {
  a: string;
  b: string;
  ar: string[];
  risk: "high" | "medium" | "low" | string;
}

export interface NavItem {
  /** English label. */
  l: string;
  /** Route slug; absent on a few design-reference items. */
  r?: string;
  /**
   * Link target. In the design this is the original filename
   * (`Dashboard.dc.html`); the web app rewrites it to an app route.
   */
  href: string;
  /**
   * RBAC key (`Dashboard`). Set when `href` has been rewritten to a route, so
   * permission filtering no longer has to parse it out of a filename.
   */
  screenKey?: string;
}

export interface NavGroup {
  label: string;
  icon: string;
  items: NavItem[];
}

export type Lang = "en" | "ar";
export type Theme = "light" | "dark";

/** The signed-in principal, decoded from the JWT. */
export interface Principal {
  sub: string;
  role: RoleId;
  orgId: string;
  branchId: string | null;
  scope: DataScope;
  name: string;
  email: string;
}
