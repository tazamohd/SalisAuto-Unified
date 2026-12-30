/** RBAC matrix (BLK-013 pack Q) — the PERMS matrix as editable cells.
 *
 *  Each row is one module→role cell: which actions (v/c/e/d/a/x) that role
 *  has on that module. A blank string means denied.
 *
 *  The server loads the matrix at startup and caches it; changes invalidate
 *  the cache immediately. When no rows exist, the static PERMS constant
 *  from `packages/contract/src/rbac.ts` is the fallback.
 *
 *  `admin` module owns this; `superadmin` and `owner` hold full grants.
 */
import { z } from 'zod'
import { appRow } from './common'
import { PERMS, type ModuleId } from '../rbac'

/** The modules a tenant may override, for a role (`rbac_matrix`) or for one
 *  person (`user_access_grants`). A module `PERMS` enforces that is not here
 *  must be in `RBAC_MODULES_NOT_OVERRIDABLE` below, with its reason;
 *  `test/rbac-matrix-modules.test.ts` fails when it is in neither. */
export const rbacModule = z.enum([
  'dashboard', 'jobcards', 'appointments', 'estimates', 'customers',
  'vehicles', 'inventory', 'procurement', 'invoices', 'payments',
  'accounting', 'hr', 'technicians', 'crm', 'callcenter', 'reports',
  'approvals', 'kiosk', 'execreports', 'portaltech', 'portalcustomer',
  'portalsupplier', 'portalprocure', 'insurance', 'expenses', 'ai', 'aiadmin',
  'admin', 'departments', 'settings', 'superadmin', 'audit', 'network',
  'compliance', 'quality', 'safety',
  'timeclock', 'performance',
  'receiving', 'signonbehalf',
  'portalfleet', 'portalinsurer',
])
export type RbacModule = z.infer<typeof rbacModule>

/** Modules `PERMS` enforces that a tenant may not override, and why. A write
 *  that names one is refused as an unknown module. */
export const RBAC_MODULES_NOT_OVERRIDABLE: Readonly<Partial<Record<ModuleId, string>>> = {
  /* Acting as a named person belongs to the platform operator, and `PERMS`
   * withholds it from `owner` on purpose (see `impersonation` in `rbac.ts`).
   * `canImpersonate` reads the static table and requires the `platform`
   * scope, so a tenant's cell could not grant it today; it would only show a
   * permission the server refuses, and would become a real grant if that
   * check ever read the effective matrix. */
  impersonation: 'Platform operator only: a tenant may not grant anyone the authority to act as its users.',
}

export const rbacRole = z.enum([
  'owner', 'superadmin', 'manager', 'advisor', 'technician', 'qc',
  'parts', 'accountant', 'hr', 'frontdesk', 'callcenter', 'procurement',
  'supplier', 'customer', 'test',
])
export type RbacRole = z.infer<typeof rbacRole>

export const rbacActions = z.string().regex(/^[vcedax]{0,6}$/)
export type RbacActions = z.infer<typeof rbacActions>

export const rbacMatrixCreate = z.object({
  module: rbacModule,
  role: rbacRole,
  actions: rbacActions.default(''),
})
export type RbacMatrixCreate = z.infer<typeof rbacMatrixCreate>

export const rbacMatrixUpdate = z.object({
  actions: rbacActions,
})
export type RbacMatrixUpdate = z.infer<typeof rbacMatrixUpdate>

export const rbacMatrixRow = appRow({
  module: rbacModule,
  role: rbacRole,
  actions: z.string(),
})
export type RbacMatrixRow = z.infer<typeof rbacMatrixRow>

/** Static fallback when no DB rows exist — a direct alias of the canonical
 *  `PERMS`, never a hand-copied duplicate. A second literal would drift the
 *  moment the design matrix moved and both copies would keep passing their own
 *  tests while the server enforced the wrong table. */
export const DEFAULT_PERMS: Readonly<Record<string, Readonly<Record<string, string>>>> = PERMS
export type DefaultPerms = typeof DEFAULT_PERMS