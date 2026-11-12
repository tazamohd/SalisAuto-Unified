/**
 * Compatibility layer for screens ported from the prototypes.
 *
 * Every screen does `import("./gms-data.js")` and then calls `D.currentRole()`,
 * `D.navFor(D.NAV, ...)`, `D.can(...)` — helpers whose design versions read
 * `localStorage` directly. The transpiler repoints that import here.
 *
 * The data and the rules come from @salis/shared (the same module the API uses,
 * so the two cannot drift); this file only re-adds the design's call signatures
 * and binds the implicit "current role" to the app session.
 */
import {
  MOBILE_HREF as MOBILE_HREF_FILES,
  NAV as NAV_FILES,
  ROLES,
  ROUTE_BY_FILE,
  approvalLimit as approvalLimitFor,
  can as canFor,
  canScreen as canScreenFor,
  fieldHidden as fieldHiddenFor,
  navFor as navForRole,
  resolveRole,
  roleMeta as roleMetaFor,
  screenKeyFromHref,
} from "@salis/shared";
import type { NavGroup, PermAction, RoleId } from "@salis/shared";
import { readRole } from "@/app/session";

export * from "@salis/shared";

/**
 * The sidebar model, with every `href` rewritten from a design filename to an
 * app route.
 *
 * Screens render nav links as `<a href="{{ it.href }}">`, so the value comes
 * from data at runtime and the transpiler's static link rewriting cannot reach
 * it. Rewriting here fixes every sidebar in one place.
 *
 * `screenKey` carries the original identity so `navFor` can still resolve
 * permissions after the href stops looking like a filename.
 */
export const NAV: NavGroup[] = NAV_FILES.map((group) => ({
  ...group,
  items: group.items.map((item) => {
    const key = screenKeyFromHref(item.href ?? "");
    return { ...item, screenKey: key, href: ROUTE_BY_FILE[item.href] ?? item.href };
  }),
}));

/**
 * Mobile targets resolve to the same route as their desktop twin — the app
 * picks the variant by viewport rather than by URL.
 */
export const MOBILE_HREF: Record<string, string> = Object.fromEntries(
  Object.entries(MOBILE_HREF_FILES).map(([slug, file]) => [slug, ROUTE_BY_FILE[file] ?? file])
);

/**
 * The signed-in role. Reads the session store, which is hydrated from the JWT
 * at boot and falls back to the design's `salis-role` key so an existing demo
 * session keeps working.
 */
export function currentRole(): RoleId {
  return readRole();
}

export function roleMeta(id?: RoleId | null) {
  return roleMetaFor(resolveRole(id ?? currentRole()));
}

export function can(mod: string, action: PermAction, role?: RoleId | null): boolean {
  return canFor(mod, action, resolveRole(role ?? currentRole()));
}

export function canScreen(screen: string, role?: RoleId | null): boolean {
  return canScreenFor(screen, resolveRole(role ?? currentRole()));
}

export function navFor(nav: NavGroup[], role?: RoleId | null): NavGroup[] {
  return navForRole(nav, resolveRole(role ?? currentRole()));
}

export function fieldHidden(field: string, role?: RoleId | null): boolean {
  return fieldHiddenFor(field, resolveRole(role ?? currentRole()));
}

export function approvalLimit(role?: RoleId | null): number | null {
  return approvalLimitFor(resolveRole(role ?? currentRole()));
}

export { ROLES };
