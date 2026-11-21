/**
 * RBAC engine — ported from `gms-data.js` (handoff/README.md §3 calls this the
 * canonical implementation, to be shared by the frontend and the backend).
 *
 * The design's helpers read `localStorage`; these take an explicit role so the
 * API can use the exact same rules. handoff/README.md §"Enforce on both sides":
 * the frontend hides, the API re-checks every request.
 */
import { ROLES, PERMS, SCREEN_MODULE, RBAC_UNGATED, FIELD_RULES } from "./data/gms.js";
import type { NavGroup, PermAction, PermModule, RoleDef, RoleId } from "./types.js";

export const DEFAULT_ROLE: RoleId = "owner";

const ROLE_IDS = new Set<string>(ROLES.map((r) => r.id));

/** Narrows an untrusted string to a known role, falling back to `owner`. */
export function resolveRole(id: string | null | undefined): RoleId {
  return id && ROLE_IDS.has(id) ? (id as RoleId) : DEFAULT_ROLE;
}

export function roleMeta(id: RoleId): RoleDef {
  return ROLES.find((r) => r.id === id) ?? ROLES[0];
}

/**
 * Approval ceiling in SAR. `null` = unlimited, `0` = may not approve at all.
 */
export function approvalLimit(role: RoleId): number | null {
  return roleMeta(role).limit;
}

/**
 * handoff/README.md §11: "Approval Inbox permission is derived, not stored."
 * Any role with a non-zero ceiling implicitly gets `approvals: "va"`, so the
 * matrix and the screens cannot disagree.
 */
function grantFor(mod: PermModule | string, role: RoleId): string {
  if (mod === "approvals") {
    const limit = roleMeta(role).limit;
    return limit === 0 ? "" : "va";
  }
  return (PERMS[mod] ?? {})[role] ?? "";
}

export function can(mod: PermModule | string, action: PermAction, role: RoleId): boolean {
  return grantFor(mod, role).includes(action);
}

/** True when the module is visible in the sidebar for this role. */
export function canView(mod: PermModule | string, role: RoleId): boolean {
  return can(mod, "v", role);
}

/**
 * A grant of exactly `"x"` means "visible in nav but disabled with a tooltip"
 * (the read-only observer case in handoff/README.md §3).
 */
export function isReadOnlyObserver(mod: PermModule | string, role: RoleId): boolean {
  return grantFor(mod, role) === "x";
}

/** Maps a screen key (`"JobCards"`, `"CallCenter.Logs"`) to its permission module. */
export function moduleForScreen(screen: string): PermModule | undefined {
  return SCREEN_MODULE[screen];
}

/**
 * Screens with no module mapping are open by design — the auth chain, error
 * states, the Index and the three spec docs. `RBAC_UNGATED` makes that an
 * explicit decision rather than an oversight.
 */
export function canScreen(screen: string, role: RoleId): boolean {
  if (RBAC_UNGATED.includes(screen)) return true;
  const mod = SCREEN_MODULE[screen];
  if (!mod) return true;
  return can(mod, "v", role);
}

/** Strips a design filename down to its screen key: `JobCards.Mobile.dc.html` → `JobCards`. */
export function screenKeyFromHref(href: string): string {
  return href.replace(/\.dc\.html$/, "").replace(/\.Mobile$/, "");
}

/** Filters the sidebar model, dropping groups that end up empty. */
export function navFor(nav: NavGroup[], role: RoleId): NavGroup[] {
  return nav
    .map((g) => ({
      ...g,
      items: (g.items ?? []).filter((it) =>
        canScreen(it.screenKey ?? screenKeyFromHref(it.href ?? ""), role)
      ),
    }))
    .filter((g) => g.items.length > 0);
}

/** Field-level redaction — see FIELD_RULES in the design data. */
export function fieldHidden(field: string, role: RoleId): boolean {
  const rule = FIELD_RULES.find((f) => f.field === field);
  return !!rule && rule.hidden.includes(role);
}

/** Every field this role may not see, for building API response filters. */
export function redactedFields(role: RoleId): string[] {
  return FIELD_RULES.filter((f) => f.hidden.includes(role)).map((f) => f.field);
}

/**
 * Where each role lands after sign-in (handoff/README.md §4).
 */
export const ROLE_HOME: Partial<Record<RoleId, string>> = {
  supplier: "/portal/supplier",
  customer: "/portal/customer",
  technician: "/portal/technician",
  superadmin: "/super-admin",
  callcenter: "/call-center",
  procurement: "/portal/procurement",
};

export function homeForRole(role: RoleId): string {
  return ROLE_HOME[role] ?? "/dashboard";
}

/** True when an amount needs escalation beyond this role's ceiling. */
export function needsEscalation(amountSar: number, role: RoleId): boolean {
  const limit = approvalLimit(role);
  if (limit === null) return false;
  if (limit === 0) return true;
  return amountSar > limit;
}
