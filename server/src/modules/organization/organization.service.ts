/** Organization rules: reading the caller's own tenant's registration
 *  identity, and the profile write (name and registration numbers).
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns the row; the route presents it with the deployment's VAT
 *  rate. Queries live in `organization.repository.ts`. The read is
 *  deliberately ungated and the write is gated on `admin:e` in its route; the
 *  "why" is written at the top of `routes/organization.ts` and
 *  `routes/org-admin.ts`.
 */
import type { z } from 'zod'
import type { organizationProfileUpdate } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { notFound } from '../../http/errors'
import * as repo from './organization.repository'
import type { OrganizationRow } from './organization.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** The profile fields the write touches, as audited and as returned. */
function pickProfile(row: OrganizationRow) {
  return {
    name: row.name,
    nameAr: row.nameAr,
    vatNumber: row.vatNumber,
    crNumber: row.crNumber,
  }
}

/** The caller's own organization: name, kind and registration numbers. */
export async function ownIdentity(tx: Tx, principal: Principal) {
  const row = await repo.findIdentity(tx, principal.orgId)
  if (!row) throw notFound('Organization')
  return row
}

/** Applies a validated profile patch to the caller's own organization. Only
 *  the fields present in the patch change; an empty Arabic name clears it.
 *  Audited with the profile fields before and after. */
export async function updateProfile(
  tx: Tx,
  principal: Principal,
  patch: z.infer<typeof organizationProfileUpdate>,
  meta: AuditMeta = {},
): Promise<ReturnType<typeof pickProfile>> {
  const before = await repo.findLive(tx, principal.orgId)
  if (!before) throw notFound('Organization')

  const values: Parameters<typeof repo.updateOrganization>[2] = {}
  if (patch.name !== undefined) values.name = patch.name
  if (patch.nameAr !== undefined) values.nameAr = patch.nameAr && patch.nameAr.length > 0 ? patch.nameAr : null
  if (patch.vatNumber !== undefined) values.vatNumber = patch.vatNumber
  if (patch.crNumber !== undefined) values.crNumber = patch.crNumber

  const after = await repo.updateOrganization(tx, before.id, values)
  if (!after) throw notFound('Organization')

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'organization',
    entityId: before.id,
    before: pickProfile(before),
    after: pickProfile(after),
    ...meta,
  })

  return pickProfile(after)
}
