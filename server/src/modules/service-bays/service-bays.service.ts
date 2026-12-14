/** Service bays rules: the bay board — occupancy read from the job cards, and
 *  `unknown` rather than `free` for a reader who cannot see every job — and
 *  moving a car into or out of a bay.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `service-bays.repository.ts`. The route has already checked the
 *  `jobcards` grant before any of this runs. The "why" of the board is
 *  written at the top of `routes/workshop-ops/service-bays.ts`.
 */
import { BAY_OCCUPYING_STAGES } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import * as repo from './service-bays.repository'

export type { BayJobRow } from './service-bays.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

type Occupancy = 'free' | 'occupied' | 'blocked' | 'unknown'

export async function bayBoard(tx: Tx, principal: Principal) {
  /* `own`/`assigned` read a subset of the job cards, so an empty bay is not
   * evidence of a free one. */
  const partialView = principal.scope === 'own' || principal.scope === 'assigned'
  const board = await repo.bayBoardRows(tx)

  const bays = board.map((row) => {
    const occupancy: Occupancy =
      row.status === 'blocked'
        ? 'blocked'
        : row.job_id
          ? 'occupied'
          : partialView
            ? 'unknown'
            : 'free'
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      nameAr: row.name_ar,
      kind: row.kind,
      status: row.status,
      occupancy,
      blockedReason: row.status === 'blocked' ? row.blocked_reason : null,
      blockedSince: row.blocked_since ? new Date(row.blocked_since).toISOString() : null,
      job: row.job_id
        ? {
            id: row.job_id,
            code: row.job_code,
            vehicle: row.vehicle_label,
            customer: row.customer_name,
            stage: row.stage,
            since: row.job_updated_at ? new Date(row.job_updated_at).toISOString() : null,
          }
        : null,
      /* The technician is the job's assignee. Null when the job is
       * unassigned — shown as such, not as a name. */
      technician: row.technician_id ? { id: row.technician_id, name: row.technician_name } : null,
    }
  })

  const tally = (o: Occupancy) => bays.filter((b) => b.occupancy === o).length
  return {
    bays,
    totals: {
      bays: bays.length,
      free: tally('free'),
      occupied: tally('occupied'),
      blocked: tally('blocked'),
      unknown: tally('unknown'),
    },
    /** False for `own`/`assigned` readers — see the route file's header. */
    occupancyComplete: !partialView,
    /** A car's time in a bay is not measured: nothing records the moment it
     *  entered one. `job.since` is when the job card last changed. */
    bayTimeTracked: false,
  }
}

/** Move the job's car into `bayId`, or out of its bay when `bayId` is null. */
export async function assignJobBay(
  tx: Tx,
  principal: Principal,
  jobRef: string,
  bayId: string | null,
  meta: AuditMeta = {},
): Promise<repo.BayJobRow> {
  const job = await repo.lockJobByRef(tx, jobRef)
  if (!job) throw notFound('Job card')

  if (bayId !== null) {
    if (!(BAY_OCCUPYING_STAGES as readonly string[]).includes(job.stage)) {
      throw ruleViolated(
        `A job at ${job.stage} is past the workshop floor, so it cannot be put in a bay.`,
        'bayId',
      )
    }
    /* Locked, so two counters moving cars into the same bay serialise here
     * rather than racing to the unique index. */
    const bay = await repo.lockBay(tx, bayId)
    if (!bay) throw notFound('Service bay')
    if (bay.status === 'blocked') {
      throw ruleViolated(`Bay ${bay.code} is out of service${bay.blockedReason ? `: ${bay.blockedReason}` : ''}.`, 'bayId')
    }
    const holder = await repo.findOtherBayHolder(tx, bay.id, job.id)
    if (holder) throw conflict(`Bay ${bay.code} already holds job card ${holder.code}.`)
  }

  const after = await repo.updateJobBay(tx, job.id, job.version, { bayId, updatedBy: principal.userId })
  if (!after) throw conflict('This job changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: 'assign',
    entity: 'job_card',
    entityId: after.id,
    before: { bayId: job.bayId },
    after: { bayId: after.bayId },
    reason: after.bayId ? 'moved into a service bay' : 'taken out of its service bay',
    ...meta,
  })
  return after
}
