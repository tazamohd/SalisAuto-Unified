/** Organizations, seen from the platform (BLK-013 pack Q).
 *
 *  An organization row *is* the tenant, so this is not a tenant-owned entity
 *  and has no collection route: the only writer of its status is the platform
 *  operator, through `POST /platform/organizations/:id/suspend|activate`
 *  (`server/src/routes/platform.ts`). A tenant reads its own row through
 *  `GET /organization` and can never change its status — 0036's trigger
 *  refuses that outside the platform scope even though `p_self` would allow
 *  the UPDATE.
 */
import { z } from 'zod'
import { ulid } from '../primitives'

export const organizationStatus = z.enum(['active', 'suspended'])
export type OrganizationStatus = z.infer<typeof organizationStatus>

/** What kind of business a tenant is. Chosen once, on the registration form,
 *  and stored on the organization row (`organizations.kind`, drizzle/0054).
 *
 *  The platform was built around the garage, and every tenant still runs the
 *  same application with the same role matrix: a fleet operator's owner holds
 *  what a garage's owner holds. What the kind changes is how the account
 *  presents itself — what the registration form asks for, where a new owner
 *  lands, and what the organization is listed as — not what it may do. A
 *  tenant-kind-specific permission matrix is a later decision, which is why
 *  this is a column and not five role ids.
 *
 *  `garage` is the default for every row that predates the column. A car
 *  owner is not an organization kind: a customer registers *at* a garage
 *  (`publicCustomerRegister`), never as a tenant. */
export const ORGANIZATION_KINDS = ['garage', 'fleet', 'insurer', 'parts_store', 'supplier'] as const
export const organizationKind = z.enum(ORGANIZATION_KINDS)
export type OrganizationKind = z.infer<typeof organizationKind>

/** English source strings; the app translates them at render. `home` is
 *  where that kind's owner lands after registering — the screen the kind
 *  exists for, which the garage dashboard is not. `noun` names the business in
 *  the default organization name (`${name}’s Workshop`). */
export const ORGANIZATION_KIND_META: Readonly<
  Record<OrganizationKind, { label: string; noun: string; home: string }>
> = {
  garage: { label: 'Garage', noun: 'Workshop', home: '/dashboard' },
  fleet: { label: 'Fleet operator', noun: 'Fleet', home: '/fleet-management' },
  insurer: { label: 'Insurance company', noun: 'Insurance', home: '/insurance-claims' },
  parts_store: { label: 'Spare parts store', noun: 'Parts Store', home: '/spare-parts' },
  supplier: { label: 'Supplier', noun: 'Supply', home: '/supplier-portal' },
}

/** The services a garage opens with.
 *
 *  Registration used to create the organization, its main branch and the
 *  owner and nothing else — so a new garage's booking form had a service list
 *  with nothing in it. The owner adds times, prices and more services on the
 *  services screen (`service-catalog`, 0204). These eight are the design's own service picker (the same
 *  list the demo seed carries and the job card's `jobService` enum names), one
 *  row each, org-wide, written in the registration transaction. The icon is a
 *  lucide name, as the `services` table stores it.
 *
 *  Only a garage gets them: a fleet operator, insurer, parts store or
 *  supplier is not a workshop, and its booking form takes a typed service
 *  until it sets up a list of its own. */
export const DEFAULT_GARAGE_SERVICES: readonly { icon: string; label: string }[] = [
  { icon: 'Wrench', label: 'Maintenance' },
  { icon: 'Cog', label: 'Repair' },
  { icon: 'SearchCheck', label: 'Diagnostics' },
  { icon: 'ClipboardCheck', label: 'Inspection' },
  { icon: 'CircleDot', label: 'Tire Service' },
  { icon: 'Car', label: 'Body & Paint' },
  { icon: 'Wind', label: 'AC Service' },
  { icon: 'Droplets', label: 'Oil Change' },
]

export function defaultServicesFor(kind: OrganizationKind): readonly { icon: string; label: string }[] {
  return kind === 'garage' ? DEFAULT_GARAGE_SERVICES : []
}

/** The organization lifecycle (enforced by
 *  `checkTransition('organization', …)` in `rules/transitions.ts`, and by the
 *  CHECK constraint in `drizzle/0036_platform_admin.sql`).
 *
 *  R4 directory-style: both moves are reversible and nothing is final — a
 *  suspension is a lever, not an ending. Closing a tenant for good
 *  (`deleted_at`) is deliberately not exposed. Every state is still named, so
 *  a legacy or corrupt stored value fails closed rather than moving. */
export const ORGANIZATION_STATUS_TRANSITIONS: Readonly<
  Record<OrganizationStatus, readonly OrganizationStatus[]>
> = {
  active: ['suspended'],
  suspended: ['active'],
}

/** Suspending cuts every user of the tenant off (login, refresh and role
 *  switch refuse; open sessions are revoked), so the reason is mandatory — it
 *  is stored on the row and in the platform audit trail. `version` is the
 *  optimistic-concurrency guard; omitted, the move applies to whatever is
 *  current. */
export const organizationSuspend = z
  .object({
    reason: z.string().trim().min(3, 'Give a reason of at least 3 characters.').max(500),
    version: z.number().int().positive().optional(),
  })
  .strict()
export type OrganizationSuspend = z.infer<typeof organizationSuspend>

export const organizationActivate = z
  .object({
    reason: z.string().trim().max(500).optional(),
    version: z.number().int().positive().optional(),
  })
  .strict()
export type OrganizationActivate = z.infer<typeof organizationActivate>

export const platformOrganizationListQuery = z.object({
  q: z.string().trim().max(100).optional(),
  status: organizationStatus.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  sort: z.enum(['createdAt', 'name']).default('createdAt'),
  dir: z.enum(['asc', 'desc']).default('desc'),
})
export type PlatformOrganizationListQuery = z.infer<typeof platformOrganizationListQuery>

export const platformAuditQuery = z.object({
  orgId: ulid.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  before: z.string().datetime({ offset: true }).optional(),
  /** With `before`: the id of the oldest row already shown. `at` is served at
   *  millisecond precision, so rows sharing that millisecond are told apart by
   *  id rather than skipped. */
  beforeId: ulid.optional(),
})
export type PlatformAuditQuery = z.infer<typeof platformAuditQuery>

/* ── OC-04: SaaS plan catalogue and per-tenant feature flags ── */

/** One catalogue plan, as `GET /platform/plans` presents it. `limits` is the
 *  JSON the row stores — numeric ceilings (`maxUsers`, `maxBranches`) and the
 *  `features` array the plan grants. Names and limits are editable
 *  placeholders, not a packaging decision. */
export const platformPlanRow = z.object({
  code: z.string().min(1).max(40),
  name: z.string().min(1).max(120),
  limits: z.record(z.string(), z.unknown()),
  isActive: z.boolean(),
})
export type PlatformPlanRow = z.infer<typeof platformPlanRow>

/** One feature flag for one tenant, as the platform routes present it:
 *  `source` says whether the value is the plan's default or an operator's
 *  override, and `planDefault` (present on override rows) is what the flag
 *  would fall back to when the override is lifted. */
export const tenantFeatureFlagRow = z.object({
  key: z.string().min(1).max(80),
  enabled: z.boolean(),
  source: z.enum(['plan', 'override']),
  planDefault: z.boolean().optional(),
})
export type TenantFeatureFlagRow = z.infer<typeof tenantFeatureFlagRow>

/** Assigning a plan (`POST /platform/organizations/:id/plan`). The reason is
 *  mandatory for the audit trail, like every other platform move; `version`
 *  is the org row's optimistic-concurrency guard. The server refuses an
 *  assignment whose limits the tenant already exceeds. */
export const organizationPlanAssign = z
  .object({
    planCode: z.string().trim().min(1).max(40),
    reason: z.string().trim().min(3, 'Give a reason of at least 3 characters.').max(500),
    version: z.number().int().positive().optional(),
  })
  .strict()
export type OrganizationPlanAssign = z.infer<typeof organizationPlanAssign>

/** Setting a per-tenant override (`POST /platform/organizations/:id/feature-flags`).
 *  Lifting the override is the DELETE on the same key — the flag falls back to
 *  the plan's default, which the row set here always carries. */
export const featureFlagOverride = z
  .object({
    key: z.string().trim().min(1).max(80),
    enabled: z.boolean(),
    reason: z.string().trim().min(3, 'Give a reason of at least 3 characters.').max(500),
  })
  .strict()
export type FeatureFlagOverride = z.infer<typeof featureFlagOverride>
/* ── end OC-04 ── */
