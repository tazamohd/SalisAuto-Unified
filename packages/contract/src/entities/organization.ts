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
})
export type PlatformAuditQuery = z.infer<typeof platformAuditQuery>
