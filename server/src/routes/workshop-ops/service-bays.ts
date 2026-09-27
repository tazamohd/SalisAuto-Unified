/** Service bays — the board and the bay assignment (BLK-013 wave 2 · pack AC).
 *
 *  `Service-Bay-Dashboard` was a zero-stat kit. Bays now exist
 *  (`service_bays`), and the question the board answers — which bay holds
 *  which car, and who is working on it — is read from the job cards
 *  themselves: `job_cards.bay_id` on a job in a stage that holds a car.
 *  Occupancy is therefore never recorded on the bay, so the board cannot say
 *  "free" while a car sits in it.
 *
 *  **What a scoped reader cannot know, and the board says so.** A technician
 *  reads job cards under the `own` scope: RLS shows them only the jobs they are
 *  assigned. A bay held by a colleague's job is invisible to them, so reporting
 *  it "free" would be a claim RLS makes impossible to check. For `own` and
 *  `assigned` principals a bay with no visible job is reported `unknown`, not
 *  `free`. (The database still refuses a second job into an occupied bay for
 *  everyone — `job_cards_live_bay_idx` is enforced beneath RLS.)
 *
 *  Gated on `jobcards` — the module the workshop floor lives under. Reading the
 *  board is `v`; moving a car into or out of a bay is `e`, the technician's and
 *  advisor's grant for work on a job card.
 */
import { and, eq, isNull, ne, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { BAY_OCCUPYING_STAGES, jobBayAssignBody } from '@salis/contract'
import { writeAudit } from '../../audit/audit'
import { jobCards, serviceBays, technicians } from '../../db/schema'
import { withTenant } from '../../db/tenant'
import { conflict, notFound, ruleViolated } from '../../http/errors'
import { metaOf, principalOf } from '../../http/context'
import { requirePermission } from '../../security/permissions'
import { presentRow, type RouteDeps } from '../collections'
import { def, parseBody, rows } from './shared'

type Occupancy = 'free' | 'occupied' | 'blocked' | 'unknown'

const LIVE = sql.raw(BAY_OCCUPYING_STAGES.map((stage) => `'${stage}'`).join(','))

export function registerServiceBayRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.get('/workshop/bays/board', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'v')
    /* `own`/`assigned` read a subset of the job cards, so an empty bay is not
     * evidence of a free one. */
    const partialView = principal.scope === 'own' || principal.scope === 'assigned'

    return withTenant(deps.db, principal, async (tx) => {
      const board = await rows<{
        id: string
        code: string
        name: string
        name_ar: string | null
        kind: string
        status: string
        blocked_reason: string | null
        blocked_since: string | Date | null
        job_id: string | null
        job_code: string | null
        vehicle_label: string | null
        customer_name: string | null
        stage: string | null
        job_updated_at: string | Date | null
        technician_id: string | null
        technician_name: string | null
      }>(
        tx,
        sql`
          select b.id, b.code, b.name, b.name_ar, b.kind, b.status, b.blocked_reason, b.blocked_since,
                 j.id as job_id, j.code as job_code, j.vehicle_label, j.customer_name, j.stage,
                 j.updated_at as job_updated_at,
                 t.id as technician_id, t.name as technician_name
            from ${serviceBays} b
            left join ${jobCards} j
              on j.bay_id = b.id and j.deleted_at is null and j.stage in (${LIVE})
            left join ${technicians} t
              on t.id = j.assigned_tech_id and t.deleted_at is null
           where b.deleted_at is null
           order by b.code
        `,
      )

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
        /** False for `own`/`assigned` readers — see this file's header. */
        occupancyComplete: !partialView,
        /** A car's time in a bay is not measured: nothing records the moment it
         *  entered one. `job.since` is when the job card last changed. */
        bayTimeTracked: false,
      }
    })
  })

  /** `PUT /jobs/:id/bay` — `{ bayId }` moves the car into a bay, `{ bayId: null }`
   *  takes it out. */
  app.put('/jobs/:id/bay', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const body = parseBody(jobBayAssignBody, request.body, 'Expected { bayId }.')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const [job] = await tx
        .select()
        .from(jobCards)
        .where(and(isNull(jobCards.deletedAt), sql`(${jobCards.id} = ${id} or ${jobCards.code} = ${id})`))
        .limit(1)
        .for('update')
      if (!job) throw notFound('Job card')

      if (body.bayId !== null) {
        if (!(BAY_OCCUPYING_STAGES as readonly string[]).includes(job.stage)) {
          throw ruleViolated(
            `A job at ${job.stage} is past the workshop floor, so it cannot be put in a bay.`,
            'bayId',
          )
        }
        /* Locked, so two counters moving cars into the same bay serialise here
         * rather than racing to the unique index. */
        const [bay] = await tx
          .select()
          .from(serviceBays)
          .where(and(eq(serviceBays.id, body.bayId), isNull(serviceBays.deletedAt)))
          .limit(1)
          .for('update')
        if (!bay) throw notFound('Service bay')
        if (bay.status === 'blocked') {
          throw ruleViolated(`Bay ${bay.code} is out of service${bay.blockedReason ? `: ${bay.blockedReason}` : ''}.`, 'bayId')
        }
        const [holder] = await tx
          .select({ code: jobCards.code })
          .from(jobCards)
          .where(
            and(
              eq(jobCards.bayId, bay.id),
              ne(jobCards.id, job.id),
              isNull(jobCards.deletedAt),
              sql`${jobCards.stage} in (${LIVE})`,
            ),
          )
          .limit(1)
        if (holder) throw conflict(`Bay ${bay.code} already holds job card ${holder.code}.`)
      }

      const [after] = await tx
        .update(jobCards)
        .set({ bayId: body.bayId, updatedBy: principal.userId })
        .where(and(eq(jobCards.id, job.id), eq(jobCards.version, job.version)))
        .returning()
      if (!after) throw conflict('This job changed since you loaded it.')

      await writeAudit(tx, {
        actor: principal,
        action: 'assign',
        entity: 'job_card',
        entityId: after.id,
        before: { bayId: job.bayId },
        after: { bayId: after.bayId },
        reason: after.bayId ? 'moved into a service bay' : 'taken out of its service bay',
        ...metaOf(request),
      })
      return { ...(presentRow(def('jobs'), principal, after as Record<string, unknown>) as object), bayId: after.bayId }
    })
  })
}
