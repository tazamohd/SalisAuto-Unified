/** The technician's own profile (BLK-013, pack T): resolving the caller's
 *  technician record and profile, and writing the self-service fields (a
 *  phone and an emergency contact) with their audit row.
 *
 *  Queries live in `technician-profile.repository.ts`. The `portaltech:v`
 *  grant is checked by the route, which also validates the body against the
 *  `.strict()` whitelist before any transaction opens. `presentProfile` lives
 *  here because the audit row records the profile in its presented shape; the
 *  route uses the same function for the response.
 */
import { ulid } from 'ulid'
import type { z } from 'zod'
import type { technicianProfileSelfUpdate } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, ruleViolated } from '../../http/errors'
import { countAssignedJobs } from '../technician-jobs/technician-jobs.repository'
import * as repo from './technician-profile.repository'
import type { TechnicianProfileRow, TechnicianRow } from './technician-profile.repository'

export type { TechnicianProfileRow, TechnicianRow } from './technician-profile.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

export function presentProfile(row: TechnicianProfileRow | null) {
  if (!row) return null
  return {
    phone: row.phone ?? null,
    emergencyContactName: row.emergencyContactName ?? null,
    emergencyContactPhone: row.emergencyContactPhone ?? null,
    updatedAt: row.updatedAt.toISOString(),
  }
}

/** The technician record the caller is linked to, or `null`. */
export async function ownTechnician(tx: Tx, principal: Principal): Promise<TechnicianRow | null> {
  return (await repo.findTechnicianByUser(tx, principal.userId)) ?? null
}

/** The technician's open job cards: the same count as their job summary and the
 *  technician directory (LIVE-D07). */
export async function ownOpenJobs(tx: Tx, technicianId: string): Promise<number> {
  return (await countAssignedJobs(tx, technicianId)).assigned
}

/** The technician's profile row, or `null` when none was ever saved. */
export async function ownProfile(tx: Tx, technicianId: string): Promise<TechnicianProfileRow | null> {
  return (await repo.findProfileByTechnician(tx, technicianId)) ?? null
}

/** Writes the caller's own profile and returns the saved row. */
export async function updateOwnProfile(
  tx: Tx,
  principal: Principal,
  input: z.infer<typeof technicianProfileSelfUpdate>,
  meta: AuditMeta = {},
): Promise<TechnicianProfileRow> {
  const technician = await ownTechnician(tx, principal)
  if (!technician) throw ruleViolated('This account is not linked to a technician record.', 'technician')
  const before = await ownProfile(tx, technician.id)
  /* Only the keys the body carried: an omitted field is left alone, an
   * explicit null clears it. */
  const values: Record<string, unknown> = {}
  for (const key of ['phone', 'emergencyContactName', 'emergencyContactPhone'] as const) {
    if (input[key] !== undefined) values[key] = input[key] === '' ? null : input[key]
  }
  let after: TechnicianProfileRow | undefined
  if (before) {
    after = await repo.updateProfile(tx, before.id, before.version, { ...values, updatedBy: principal.userId } as never)
    if (!after) throw conflict('Your profile changed since it was loaded.')
  } else {
    after = await repo.insertProfile(tx, {
      id: ulid(),
      orgId: principal.orgId,
      branchId: principal.branchId,
      technicianId: technician.id,
      userId: principal.userId,
      ...values,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    } as never)
  }
  if (!after) throw conflict('Your profile could not be saved.')
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'technician_profile',
    entityId: after.id,
    before: presentProfile(before),
    after: presentProfile(after),
    ...meta,
  })
  return after
}
