/** Job-card lifecycle: stage transitions and assignment.
 *
 *  The stepper in the UI is a convenience. The state machine is here, so a
 *  direct API call cannot skip a gate that the screen would have blocked.
 */
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { ulid } from 'ulid'
import { z } from 'zod'
import {
  appointmentStartsAt,
  checkInPolicy,
  jobAssignBody,
  jobPriority,
  jobService,
  jobTransitionBody,
  type JobStage,
} from '@salis/contract'
import { checkQcIndependence, checkStageTransition } from '@salis/contract/rules'
import { writeAudit } from '../audit/audit'
import { appointments, inspectionFindings, inspectionMedia, jobCards, technicians } from '../db/schema'
import { assertTransition, jobCode } from '../writers'
import { withTenant, type Tx } from '../db/tenant'
import { approvalRequired, badRequest, conflict, forbidden, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { hasPermission, requirePermission } from '../security/permissions'
import { requireSodClear } from '../security/sod'
import { presentRow, type RouteDeps } from './collections'
import { readOrgDecision } from './org-decisions'
import { events } from '../notify/events'
import { accrueDeliveredForJob } from '../commissions'

function def() {
  const found = collectionByKey('jobs')
  if (!found) throw new Error('collection "jobs" is not registered')
  return found
}

/** Stages that also move the board status the design shows. Exported so the
 *  transition test can prove every stage edge projects onto a legal edge of
 *  `JOB_STATUS_TRANSITIONS` — the board status has no mover of its own. */
export const STATUS_FOR_STAGE: Partial<Record<JobStage, string>> = {
  checkin: 'pending',
  inspection: 'in_progress',
  estimate: 'in_progress',
  repair: 'in_progress',
  qc: 'in_progress',
  delivery: 'completed',
  invoiced: 'completed',
  closed: 'delivered',
}

export function registerWorkshopRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/jobs/:id/transition', async (request) => {
    const principal = principalOf(request)
    /* A caller with neither edit nor approve authority is refused before the
     * body is even read, so an outsider probing this route still sees the
     * plain 403 and learns nothing about the transition schema. */
    if (!hasPermission(principal, 'jobcards', 'e') && !hasPermission(principal, 'jobcards', 'a')) {
      requirePermission(principal, 'jobcards', 'e')
    }
    const parsed = jobTransitionBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid transition.', issue?.path.join('.'))
    }
    /* F-014: passing QC is an *approval*, not an edit. The matrix gives qc
     * `va` on jobcards — it passes quality, it releases no money (F-002) — so
     * the one transition that *is* the QC gate, qc → delivery, is gated on
     * `jobcards:a`. Every other transition moves the work itself and still
     * requires `jobcards:e`. The matrix was right; this route was wrong. */
    requirePermission(principal, 'jobcards', parsed.data.to === 'delivery' ? 'a' : 'e')
    const { id } = request.params as { id: string }

    const moved = await withTenant(deps.db, principal, async (tx) => {
      const before = await loadJob(tx, id, { forUpdate: true })
      const failure = checkStageTransition(before.stage as JobStage, parsed.data.to)
      if (failure) throw ruleViolated(failure.message, failure.field)
      /* The board status is a projection of the stage; the stage check above
       * already decided the move, so this only fires if the projection and
       * `JOB_STATUS_TRANSITIONS` ever disagree (or the row carries a status the
       * table does not know) — a backstop, never a second opinion. */
      const nextStatus = STATUS_FOR_STAGE[parsed.data.to] ?? before.status
      if (nextStatus !== before.status) assertTransition('jobStatus', before.status, nextStatus)

      /* Passing QC is an approval action, and the technician who did the work
       * may not be the one who passes it. Two checks, because they catch
       * different things:
       *
       *  - the record check: the actor is the technician currently assigned;
       *  - the trail check: the actor *performed* the repair, whoever is
       *    assigned now. That is the control the SOD table actually declares —
       *    four of its six pairs are held on both sides by one role, so no role
       *    check can express any of them (F-004). A manager who moved the job
       *    through repair and then signs off their own work passes the first
       *    check and fails the second. */
      if (parsed.data.to === 'delivery' && before.stage === 'qc') {
        requirePermission(principal, 'jobcards', 'a')
        /* F-015: `assigned_tech_id` holds a `technicians.id`, and the actor is
         * a *user* id — comparing the two could never match, so this check was
         * dead and only the audit-trail check below fired. The assignment is
         * resolved through `technicians.user_id` before the comparison. */
        const conflictFound = checkQcIndependence({
          actorUserId: principal.userId,
          performedByUserId: await assignedTechUserId(tx, before.assignedTechId),
        })
        if (conflictFound) throw forbidden(conflictFound.message)
        await requireSodClear(deps.db, tx, principal, {
          activity: 'Pass quality check',
          entity: 'job_card',
          entityId: before.id,
          ...metaOf(request),
        })
      }

      /* CC-09: completing check-in (`checkin → inspection`) honours the
       * garage's check-in policy. The screen blocks the same way, but this is
       * the gate a direct API call cannot skip. */
      let minutesLate: number | null = null
      if (parsed.data.to === 'inspection') {
        const [requirePhoto, requireCondition, lateNeedsApproval, grace] = await Promise.all([
          readOrgDecision(tx, principal.orgId, 'workshop.checkInRequirePhoto'),
          readOrgDecision(tx, principal.orgId, 'workshop.checkInConditionLog'),
          readOrgDecision(tx, principal.orgId, 'workshop.checkInLateArrivalApproval'),
          readOrgDecision(tx, principal.orgId, 'workshop.checkInLateArrivalGraceMinutes'),
        ])
        if ((requirePhoto || requireCondition) && !(await hasCheckinWalkaroundPhoto(tx, before.id))) {
          throw ruleViolated(
            'This workshop requires the check-in walkaround photo before the vehicle can move to inspection.',
            'photo',
          )
        }
        /* A vehicle received after its booked slot needs someone's approval
         * before it joins the day's work, when the garage asks for one. Two
         * things have to be true, and neither substitutes for the other: the
         * approval is *deliberate* (a flag on the request, never inferred from
         * the transition going through), and the person giving it may approve
         * job cards at all — a technician holds `e` and not `a`, so they must
         * fetch an advisor or a manager rather than wave the car through. */
        /* Only the check-in itself: `estimate → inspection` is a legal
         * back-step, and a car already in the shop is not arriving. */
        if (lateNeedsApproval && before.stage === 'checkin') {
          minutesLate = lateArrivalMinutes(before, grace ?? 0)
          if (minutesLate !== null) {
            if (parsed.data.lateArrivalApproved !== true) {
              throw approvalRequired(
                `This vehicle arrived ${minutesLate} minutes after its booked slot, which this workshop requires an approval for.`,
              )
            }
            requirePermission(principal, 'jobcards', 'a')
          }
        }
      }

      const [after] = await tx
        .update(jobCards)
        .set({
          stage: parsed.data.to,
          status: STATUS_FOR_STAGE[parsed.data.to] ?? before.status,
          qcPassedBy: parsed.data.to === 'delivery' ? principal.userId : before.qcPassedBy,
          updatedBy: principal.userId,
        })
        .where(and(eq(jobCards.id, before.id), eq(jobCards.version, before.version)))
        .returning()
      if (!after) throw conflict('This job changed since you loaded it.')

      /* CC-07: reaching `delivered` (stage `closed`) is the `delivered` trigger
       * for every issued invoice of this job. */
      if (after.status === 'delivered') {
        await accrueDeliveredForJob(tx, principal, after)
      }

      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'job_card',
        entityId: after.id,
        before: { stage: before.stage, status: before.status },
        after: {
          stage: after.stage,
          status: after.status,
          /* Who approved the late arrival is the actor on this very entry, so
           * only how late the car was needs recording. */
          ...(minutesLate === null ? {} : { lateArrivalApproved: true, minutesLate }),
        },
        reason: parsed.data.reason ?? null,
        ...metaOf(request),
      })
      return { before, after }
    })

    /* QC passed: the job is ready to go back to its owner. Filed after the
     * commit, so a notification fault cannot undo the transition. */
    if (moved.before.stage === 'qc' && moved.after.stage === 'delivery') {
      await deps.notifier?.emit(
        { orgId: principal.orgId, branchId: moved.after.branchId, actorUserId: principal.userId },
        events.jobReady(moved.after.code),
        metaOf(request),
      )
    }
    return presentRow(def(), principal, moved.after as Record<string, unknown>)
  })

  app.post('/jobs/:id/assign', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const parsed = jobAssignBody.safeParse(request.body)
    if (!parsed.success) throw badRequest('Expected { techId }.', 'techId')
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      const before = await loadJob(tx, id)
      /* The technician is looked up under the caller's own RLS context, so a
       * job cannot be assigned to someone in another organization by id. */
      const [tech] = await tx
        .select()
        .from(technicians)
        .where(and(eq(technicians.id, parsed.data.techId), isNull(technicians.deletedAt)))
        .limit(1)
      if (!tech) throw notFound('Technician')

      const [after] = await tx
        .update(jobCards)
        .set({ assignedTechId: tech.id, updatedBy: principal.userId })
        .where(and(eq(jobCards.id, before.id), eq(jobCards.version, before.version)))
        .returning()
      if (!after) throw conflict('This job changed since you loaded it.')

      await writeAudit(tx, {
        actor: principal,
        action: 'assign',
        entity: 'job_card',
        entityId: after.id,
        before: { assignedTechId: before.assignedTechId },
        after: { assignedTechId: after.assignedTechId },
        ...metaOf(request),
      })
      return presentRow(def(), principal, after as Record<string, unknown>)
    })
  })

  /** `GET /workshop/check-in-policy` — the effective per-garage check-in
   *  policy (CC-09). Read by the check-in screen; customers and suppliers are
   *  refused, and any workshop staff who can view job cards may read it. */
  app.get('/workshop/check-in-policy', async (request) => {
    const principal = principalOf(request)
    if (principal.scope === 'self' || principal.scope === 'external') {
      throw forbidden('Workshop check-in policy is read by workshop staff.')
    }
    requirePermission(principal, 'jobcards', 'v')

    return withTenant(deps.db, principal, async (tx) => {
      const [requirePhoto, conditionLog, addOnSuggestions, lateArrivalApproval] = await Promise.all([
        readOrgDecision(tx, principal.orgId, 'workshop.checkInRequirePhoto'),
        readOrgDecision(tx, principal.orgId, 'workshop.checkInConditionLog'),
        readOrgDecision(tx, principal.orgId, 'workshop.checkInAddOnSuggestions'),
        readOrgDecision(tx, principal.orgId, 'workshop.checkInLateArrivalApproval'),
      ])
      return checkInPolicy.parse({
        requirePhoto: requirePhoto ?? false,
        conditionLog: conditionLog ?? false,
        addOnSuggestions: addOnSuggestions ?? false,
        lateArrivalApproval: lateArrivalApproval ?? false,
      })
    })
  })

  /** `POST /appointments/:id/job-card` — the third of the joins DF-007 names.
   *
   *  The customer arrives for a booking and the counter opens a job card. Until
   *  now that meant retyping the customer, the vehicle and the plate from the
   *  appointment into a new job card, with nothing recording that the two were
   *  the same visit — so "how many of yesterday's bookings became work?" had no
   *  answer, and a mistyped plate had nothing to be caught against.
   *
   *  What it does and does not decide:
   *
   *  - **A kept appointment only.** `cancelled` and `no-show` are refused: they
   *    are the states that say the car did not arrive. Everything else —
   *    `confirmed`, `awaiting` — is a booking that can be walked in.
   *  - **Once.** `job_cards.appointment_id` carries a partial unique index, so a
   *    second attempt loses to the database even if two counters race.
   *  - **The customer, vehicle and plate are copied from the appointment**, not
   *    from the request. That is the whole point of the join.
   *  - **`service` is still asked for.** An appointment carries a free-text
   *    `serviceLabel` ("Full service — 40k km"); a job card carries one of eight
   *    enum values. There is no mapping between them, and guessing one would be
   *    inventing a business rule, so the counter picks it and the label travels
   *    into the job card's `complaint` where it can still be read.
   *  - **The appointment moves to `completed`.** In this status set that is the
   *    only "the booking was kept" state; the work itself is now tracked on the
   *    job card, which is where the stage machine lives.
   *
   *  The job card lands at `checkin`/`pending` — the stage machine's start —
   *  because opening one is not a transition and this route must not become a
   *  way to enter the workflow part-way through it.
   */
  app.post('/appointments/:id/job-card', async (request, reply) => {
    const principal = principalOf(request)
    /* Creating a job card, and editing the appointment it closes out. Both,
     * because this route does both. */
    requirePermission(principal, 'jobcards', 'c')
    requirePermission(principal, 'appointments', 'e')
    const parsed = appointmentJobCardBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid request.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }

    const created = await withTenant(deps.db, principal, async (tx) => {
      const [appointment] = await tx
        .select()
        .from(appointments)
        .where(and(eq(appointments.id, id), isNull(appointments.deletedAt)))
        .limit(1)
        .for('update')
      if (!appointment) throw notFound('Appointment')

      if (appointment.status === 'cancelled' || appointment.status === 'no-show') {
        throw ruleViolated(
          `A ${appointment.status} appointment was not kept, so no job card can be opened from it.`,
          'status',
        )
      }

      const [existing] = await tx
        .select({ code: jobCards.code })
        .from(jobCards)
        .where(and(eq(jobCards.appointmentId, appointment.id), isNull(jobCards.deletedAt)))
        .limit(1)
      if (existing) {
        throw conflict(`This appointment already opened job card ${existing.code}.`)
      }

      const jobId = ulid()
      const [job] = await tx
        .insert(jobCards)
        .values({
          id: jobId,
          orgId: principal.orgId,
          branchId: appointment.branchId ?? principal.branchId,
          code: jobCode(),
          appointmentId: appointment.id,
          /* The booked instant, copied onto the card so the late-arrival rule
           * reads it without reading `appointments` back through whatever
           * scope the caller happens to hold (0104). */
          bookedStartAt: appointmentStartsAt(appointment.scheduledDate, appointment.startMinute),
          customerId: appointment.customerId,
          customerName: appointment.customerName,
          vehicleId: appointment.vehicleId,
          vehicleLabel: appointment.vehicleLabel,
          /* The label's parts (0052) ride along; the odometer does not — it is
           * read off the dash at check-in, not promised at booking. */
          vehicleBrand: appointment.vehicleBrand,
          vehicleSeries: appointment.vehicleSeries,
          vehicleModel: appointment.vehicleModel,
          vehicleYear: appointment.vehicleYear,
          service: parsed.data.service,
          /* The start of the stage machine, always. */
          status: 'pending',
          stage: 'checkin',
          priority: parsed.data.priority ?? 'medium',
          /* The booked technician carries over when there was one. */
          assignedTechId: appointment.technicianId,
          /* The appointment's own words, kept where a technician will read
           * them, since they cannot be mapped into `service`. */
          complaint: parsed.data.complaint ?? appointment.serviceLabel,
          createdBy: principal.userId,
          updatedBy: principal.userId,
        })
        .returning()
      if (!job) throw notFound('Job card')

      /* The booking is done; the work is now the job card's to track. The
       * refusals above keep their own words (a not-kept booking, a second job
       * card); the table is the backstop for any other state. Same-state is
       * allowed, so a booking already marked completed without a job card
       * (before this route was the only way in) can still open one. */
      assertTransition('appointment', appointment.status, 'completed')
      const [closed] = await tx
        .update(appointments)
        .set({ status: 'completed', updatedBy: principal.userId })
        .where(and(eq(appointments.id, appointment.id), eq(appointments.version, appointment.version)))
        .returning({ status: appointments.status })
      if (!closed) throw conflict('This appointment changed since you loaded it.')

      await writeAudit(tx, {
        actor: principal,
        action: 'create',
        entity: 'job_card',
        entityId: jobId,
        after: job,
        reason: `opened from appointment ${appointment.plate} ${appointment.timeLabel}`,
        ...metaOf(request),
      })
      await writeAudit(tx, {
        actor: principal,
        action: 'transition',
        entity: 'appointment',
        entityId: appointment.id,
        before: { status: appointment.status, jobCardId: null },
        after: { status: closed.status, jobCardId: jobId, jobCardCode: job.code },
        reason: 'kept — job card opened',
        ...metaOf(request),
      })
      return presentRow(def(), principal, job as Record<string, unknown>)
    })

    reply.code(201)
    return created
  })
}

/** What opening a job card from an appointment still needs from the caller.
 *  Everything else is copied from the appointment. `service` is here because an
 *  appointment's free-text `serviceLabel` cannot be mapped to the job-card enum
 *  without inventing a mapping. */
const appointmentJobCardBody = z.object({
  service: jobService,
  priority: jobPriority.optional(),
  complaint: z.string().max(4000).optional(),
})

type JobRow = typeof jobCards.$inferSelect

/** The user behind a technician assignment, or null when the job is
 *  unassigned or the technician row carries no user mapping. Looked up under
 *  the caller's RLS context, like everything else in this file. */
async function assignedTechUserId(tx: Tx, assignedTechId: string | null): Promise<string | null> {
  if (!assignedTechId) return null
  const [tech] = await tx
    .select({ userId: technicians.userId })
    .from(technicians)
    .where(and(eq(technicians.id, assignedTechId), isNull(technicians.deletedAt)))
    .limit(1)
  return tech?.userId ?? null
}

/** Whether the check-in walkaround has been recorded with at least one photo.
 *  The check-in screen records the exterior-condition walkaround as an
 *  `inspection_findings` row (category `Walkaround`) whose first capture both
 *  creates the finding and uploads into it, so "mandatory photo" and
 *  "condition log" both mean this record exists with at least one media row. */
async function hasCheckinWalkaroundPhoto(tx: Tx, jobCardId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: inspectionFindings.id })
    .from(inspectionFindings)
    .innerJoin(
      inspectionMedia,
      and(
        eq(inspectionMedia.findingId, inspectionFindings.id),
        eq(inspectionMedia.jobCardId, inspectionFindings.jobCardId),
      ),
    )
    .where(
      and(
        eq(inspectionFindings.jobCardId, jobCardId),
        eq(inspectionFindings.category, 'Walkaround'),
        isNull(inspectionFindings.deletedAt),
        isNull(inspectionMedia.deletedAt),
      ),
    )
    .limit(1)
  return row !== undefined
}

/** How many minutes after its booked slot the vehicle was received, or `null`
 *  when no approval is owed — it arrived inside the garage's grace, or the card
 *  has no booked time at all and so cannot be late for one (a car that arrived
 *  at the counter is not a late arrival).
 *
 *  Both sides come off the job card: `bookedStartAt` was copied from the
 *  appointment when the card was opened from it, and `createdAt` is when the
 *  card was opened, which is when the vehicle was received. Reading the
 *  booking back out of `appointments` instead would make the rule depend on
 *  whether the caller's scope can see that row — see 0104.
 */
function lateArrivalMinutes(
  job: { bookedStartAt: Date | string | null; createdAt: Date | string },
  graceMinutes: number,
): number | null {
  if (job.bookedStartAt === null) return null
  const bookedAt = new Date(job.bookedStartAt).getTime()
  const late = Math.floor((new Date(job.createdAt).getTime() - bookedAt) / 60_000)
  return late > graceMinutes ? late : null
}

async function loadJob(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<JobRow> {
  const base = tx
    .select()
    .from(jobCards)
    .where(and(isNull(jobCards.deletedAt), sql`(${jobCards.id} = ${ref} or ${jobCards.code} = ${ref})`))
    .limit(1)
  const rows = options.forUpdate ? await base.for('update') : await base
  const row = rows[0]
  if (!row) throw notFound('Job card')
  return row
}
