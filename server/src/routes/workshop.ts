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
  checkInPolicy,
  FUEL_LEVEL_EIGHTHS,
  jobAssignBody,
  jobPriority,
  jobService,
  jobTransitionBody,
  type CheckInPolicy,
  type ExpectedSource,
  type JobAssignBody,
  type JobCheckInIntake,
  type JobStage,
} from '@salis/contract'
import { checkCheckInPolicy, checkQcIndependence, checkStageTransition, mayCloseJobByHand } from '@salis/contract/rules'
import { writeAudit } from '../audit/audit'
import { appointments, inspectionFindings, inspectionMedia, jobCards, technicians } from '../db/schema'
import { assertTransition, jobCode } from '../writers'
import { withTenant, type Principal, type Tx } from '../db/tenant'
import { orgTimeZone } from '../db/org-timezone'
import { badRequest, conflict, forbidden, notFound, ruleViolated } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { hasPermission, requirePermission } from '../security/permissions'
import { requireSodClear } from '../security/sod'
import { presentRow, type RouteDeps } from './collections'
import { readOrgDecision } from './org-decisions'
/* CC-02: the role gate and the duration advice live in their own module, so
 * this file gains two call sites rather than a block of new logic. */
import { assertMayAssign, expectedDurationFor } from './expected-duration'
import { events } from '../notify/events'
import { announceServiceMove } from '../notifications/service-moves'
import { offerAssignment } from './job-assignment'
import {
  STATUS_FOR_STAGE,
  checkJobStageGates,
  moveJobStage,
  type CheckInIntakeColumns,
} from './stage-gates'
import { recordOdometerReading } from '../odometer'
import { resolveJobVehicle } from '../vehicle-registry'

function def() {
  const found = collectionByKey('jobs')
  if (!found) throw new Error('collection "jobs" is not registered')
  return found
}

/* The status projection moved to `stage-gates.ts` with the move itself, so
 * the automatic moves write exactly what this route writes. Re-exported for
 * the tests that pin it here. */
export { STATUS_FOR_STAGE }

export function registerWorkshopRoutes(app: FastifyInstance, deps: RouteDeps): void {
  app.post('/jobs/:id/transition', async (request) => {
    const principal = principalOf(request)
    /* A caller with no authority over job cards at all is refused before the
     * body is even read, so an outsider probing this route still sees the
     * plain 403 and learns nothing about the transition schema. `c` counts:
     * the front desk holds it for the one transition it may make (below). */
    if (
      !hasPermission(principal, 'jobcards', 'e') &&
      !hasPermission(principal, 'jobcards', 'a') &&
      !hasPermission(principal, 'jobcards', 'c')
    ) {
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
     * requires `jobcards:e`. The matrix was right; this route was wrong.
     *
     * Workshop flow phase 6: closing a card by hand is the same kind of act —
     * a manager signing the job off past the automatic close — so it needs
     * `jobcards:a` too. The automatic close (`autoAdvanceJob`) runs as the
     * system and is not a person's grant.
     *
     * P1-5: completing the check-in the front desk opened (`checkin →
     * inspection`) is the intake act itself — odometer, fuel, belongings,
     * CC-09's fields — priced by no one, so `jobcards:c` carries it and the
     * receptionist is no longer told "your role may not edit job cards" for
     * the one move that is theirs. The stage graph also allows `inspection`
     * from `estimate` (sending a quote back for another look), which is not
     * intake, so once the card is loaded that move is held to `e` below.
     * Every other transition still needs `e` (or `a` for the approvals).
     * `a` alone does not open it: F-014 gives the qc role `a` for the QC
     * gate's approvals only, never for a workflow move. */
    if (parsed.data.to === 'inspection') {
      if (
        !hasPermission(principal, 'jobcards', 'c') &&
        !hasPermission(principal, 'jobcards', 'e')
      ) {
        requirePermission(principal, 'jobcards', 'e')
      }
    } else if (parsed.data.to === 'repair') {
      /* The QC gate has two outcomes, and both are the inspector's to take.
       * `JOB_STAGE_TRANSITIONS` says so: `qc: ['delivery', 'repair']` - pass
       * and fail, the same decision at the same moment by the same person.
       * `delivery` rode `jobcards:a` and `repair` did not, so the qc role
       * (`va`) could pass a car and not fail one. `qc-results.ts` already
       * takes `a` to *record* a return for rework, so one button's two guards
       * disagreed: the record was written and the move was refused, leaving
       * the card at `qc` with a failure recorded against it.
       *
       * `a` is admitted here and narrowed to that one move once the card is
       * loaded, below - `repair` is also reachable from `estimate`, which is
       * starting the work rather than judging it and stays on `e`. Same shape
       * as the `inspection` carve-out above, for the same reason: the
       * from-stage is not known until the row is read. */
      if (
        !hasPermission(principal, 'jobcards', 'a') &&
        !hasPermission(principal, 'jobcards', 'e')
      ) {
        requirePermission(principal, 'jobcards', 'e')
      }
    } else {
      requirePermission(principal, 'jobcards', parsed.data.to === 'delivery' || parsed.data.to === 'closed' ? 'a' : 'e')
    }
    /* And only advisors and managers (and the owner) close by hand: the QC
     * inspector holds `a` to pass QC, not to sign the job off. */
    if (parsed.data.to === 'closed' && !mayCloseJobByHand(principal.role)) {
      throw forbidden('Only an advisor or a manager can close a job card by hand.')
    }
    const { id } = request.params as { id: string }

    const moved = await withTenant(deps.db, principal, async (tx) => {
      const before = await loadJob(tx, id, { forUpdate: true })
      /* The P1-5 carve-out above is for completing check-in only. */
      if (parsed.data.to === 'inspection' && before.stage !== 'checkin') {
        requirePermission(principal, 'jobcards', 'e')
      }
      /* And the carve-out for `repair` is for failing QC only: `estimate ->
       * repair` is the work starting, which `a` does not carry. */
      if (parsed.data.to === 'repair' && before.stage !== 'qc') {
        requirePermission(principal, 'jobcards', 'e')
      }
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
       * garage's check-in policy. The decision itself is the contract's pure
       * `checkCheckInPolicy`, so the screen and this route cannot drift and
       * the rule is tested without a database; everything here is the facts it
       * judges. The screen blocks on the same two walkaround flags, but this
       * is the gate a direct API call cannot skip.
       *
       * "Approved" for a late arrival means a principal holding `jobcards:a`
       * completed the check-in: the transition's audit row already names them
       * and carries the reason they typed, so the approval is on the record
       * without a second queue to clear. */
      if (parsed.data.to === 'inspection') {
        const policy = await readCheckInPolicy(tx, principal.orgId)
        const walkaround = await walkaroundState(tx, before.id)
        const failure = checkCheckInPolicy(policy, {
          ...walkaround,
          minutesLate: policy.lateArrivalApproval ? minutesPastBookedArrival(before) : null,
          actorMayApprove: hasPermission(principal, 'jobcards', 'a'),
        })
        if (failure) throw ruleViolated(failure.message, failure.field)
      }

      /* Workshop flow phase 2: the business gate on this edge — customer
       * approval before repair, work stopped before QC, an issued invoice,
       * payment and sign-off before closing. The garage's `workshop.gate*`
       * decisions say which apply; unset means on. */
      const gate = await checkJobStageGates(tx, principal.orgId, before, before.stage as JobStage, parsed.data.to)
      if (gate) throw ruleViolated(gate.message, gate.field)

      /* The structured intake belongs to this edge alone (0173). On any other
       * it is a request to write a check-in onto a card that is past its
       * counter — refused, never quietly dropped. */
      const intake = checkInIntakeColumns(parsed.data.intake, before, parsed.data.to)
      /* The odometer goes through the one writer of `odometer_readings` and the
       * one mover of `vehicles.mileage_km` (CC-04, `odometer.ts`) — against the
       * vehicle the *card* is linked to, which the caller never names. A
       * rollback without a supervisor's override throws here, and takes the
       * whole transition with it: no stage move, no intake columns, no reading.
       * A card opened from a label alone has no vehicle to move, so its reading
       * stays on the card and the audit row says so. */
      if (typeof parsed.data.intake?.odometerKm === 'number') {
        if (before.vehicleId) {
          await recordOdometerReading(tx, principal, {
            vehicleId: before.vehicleId,
            jobCardId: before.id,
            source: 'checkin',
            km: parsed.data.intake.odometerKm,
            override: parsed.data.intake.odometerOverride ?? null,
          })
        }
      }

      return moveJobStage(tx, principal, before, parsed.data.to, {
        reason: parsed.data.reason ?? null,
        meta: metaOf(request),
        intake,
      })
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
    /* CC-08: the customer hears about the two stage moves that mean something
     * to them — the repair is done (it goes to QC), and the car is ready. Each
     * is once per job (`source_ref`), and a QC rejection that sends the job
     * back to repair and forward again does not tell them twice. */
    const announced = moved.after.stage === 'qc' ? 'work_finished' : moved.after.stage === 'delivery' ? 'ready_for_delivery' : null
    if (announced && moved.before.stage !== moved.after.stage) {
      await announceServiceMove(
        { db: deps.db, messaging: deps.messaging, log: request.log },
        { orgId: principal.orgId, jobCardId: moved.after.id, event: announced, sourceRef: 'stage' },
      )
    }
    return presentRow(def(), principal, moved.after as Record<string, unknown>)
  })

  /** `POST /jobs/:id/assign` — the technician, and (CC-02) the expected
   *  duration whoever assigns the job sets at the same moment.
   *
   *  Two gates, not one. `jobcards:e` is the permission; on top of it the
   *  garage may name the roles allowed to assign (`workshop.expectedDuration-
   *  Roles`, D-094), which is a narrower, per-tenant question the static matrix
   *  cannot express. Unset, the second gate is inert and this route behaves
   *  exactly as it did before CC-02.
   *
   *  The duration itself: sent, it is recorded with the source the caller
   *  declares and the setter and timestamp the server stamps. Omitted, it is
   *  auto-filled from the garage's own median net time *only* if the garage
   *  switched auto-fill on (D-095) and there are enough completed jobs of this
   *  service to have a median — otherwise it stays null and the efficiency KPI
   *  is withheld for that job rather than computed against a number nobody
   *  stated. A reassignment never silently rewrites a duration that is already
   *  on the card: an expectation set before the work started is the one the
   *  work should be measured against. */
  app.post('/jobs/:id/assign', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, 'jobcards', 'e')
    const parsed = jobAssignBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Expected { techId }.', issue?.path.join('.') || 'techId')
    }
    const { id } = request.params as { id: string }

    return withTenant(deps.db, principal, async (tx) => {
      /* CC-02: the per-garage role gate, before anything is read or written. */
      await assertMayAssign(tx, principal)
      const before = await loadJob(tx, id)
      /* The technician is looked up under the caller's own RLS context, so a
       * job cannot be assigned to someone in another organization by id. */
      const [tech] = await tx
        .select()
        .from(technicians)
        .where(and(eq(technicians.id, parsed.data.techId), isNull(technicians.deletedAt)))
        .limit(1)
      if (!tech) throw notFound('Technician')

      const expectedPatch = await resolveAssignedExpected(tx, principal, before, parsed.data)

      const [after] = await tx
        .update(jobCards)
        .set({ assignedTechId: tech.id, updatedBy: principal.userId, ...expectedPatch })
        .where(and(eq(jobCards.id, before.id), eq(jobCards.version, before.version)))
        .returning()
      if (!after) throw conflict('This job changed since you loaded it.')

      /* CC-03: assigning is an *offer* the technician answers — accepted,
       * rejected (back to the pool) or change_requested. Filed in this
       * transaction, so an offer cannot exist for an assignment that did not
       * commit; the outgoing offer is superseded, never deleted. */
      await offerAssignment(tx, principal, after, tech)

      await writeAudit(tx, {
        actor: principal,
        action: 'assign',
        entity: 'job_card',
        entityId: after.id,
        before: {
          assignedTechId: before.assignedTechId,
          expectedMinutes: before.expectedMinutes,
          expectedSource: before.expectedSource,
        },
        after: {
          assignedTechId: after.assignedTechId,
          expectedMinutes: after.expectedMinutes,
          expectedSource: after.expectedSource,
        },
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

    return withTenant(deps.db, principal, async (tx) => readCheckInPolicy(tx, principal.orgId))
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

      /* A booking taken without picking a registered car still carries its
       * plate: the card links to the register by it, or registers it
       * (`vehicle-registry.ts`), instead of opening against the label alone. */
      const vehicleId =
        appointment.vehicleId ??
        (await resolveJobVehicle(tx, principal, {
          vehiclePlate: appointment.plate,
          customerId: appointment.customerId,
          customerName: appointment.customerName,
          vehicleLabel: appointment.vehicleLabel,
          vehicleBrand: appointment.vehicleBrand,
          vehicleSeries: appointment.vehicleSeries,
          vehicleModel: appointment.vehicleModel,
          vehicleYear: appointment.vehicleYear,
          branchId: appointment.branchId ?? principal.branchId,
        }))

      const jobId = ulid()
      const [job] = await tx
        .insert(jobCards)
        .values({
          id: jobId,
          orgId: principal.orgId,
          branchId: appointment.branchId ?? principal.branchId,
          code: jobCode(),
          appointmentId: appointment.id,
          /* The booked instant, in this organization's own zone, so the
           * late-arrival rule reads it off the card rather than back out of
           * `appointments` through whatever row scope the caller happens to
           * hold (0120). */
          bookedStartAt: sql`(${appointment.scheduledDate}::timestamp + make_interval(mins => ${appointment.startMinute})) at time zone ${await orgTimeZone(tx, principal.orgId)}`,
          customerId: appointment.customerId,
          customerName: appointment.customerName,
          vehicleId,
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

/** The garage's effective check-in policy (CC-09). Every flag is a
 *  `workshop.*` org decision with no default, so an unset key is "off" — a
 *  garage that was never asked the question is not held to the answer. Read by
 *  `GET /workshop/check-in-policy` for the screen and by the
 *  `checkin → inspection` transition for the gate, from this one place so the
 *  two cannot disagree. */
async function readCheckInPolicy(tx: Tx, orgId: string): Promise<CheckInPolicy> {
  const [requirePhoto, conditionLog, addOnSuggestions, lateArrivalApproval] = await Promise.all([
    readOrgDecision(tx, orgId, 'workshop.checkInRequirePhoto'),
    readOrgDecision(tx, orgId, 'workshop.checkInConditionLog'),
    readOrgDecision(tx, orgId, 'workshop.checkInAddOnSuggestions'),
    readOrgDecision(tx, orgId, 'workshop.checkInLateArrivalApproval'),
  ])
  return checkInPolicy.parse({
    requirePhoto: requirePhoto ?? false,
    conditionLog: conditionLog ?? false,
    addOnSuggestions: addOnSuggestions ?? false,
    lateArrivalApproval: lateArrivalApproval ?? false,
  })
}

/** The check-in walkaround as recorded so far: whether the exterior-condition
 *  record exists at all, and how many photos hang off it. The check-in screen
 *  records the walkaround as an `inspection_findings` row (category
 *  `Walkaround`) and uploads each capture into it, so the condition log is the
 *  finding and the mandatory photo is its media — two policy flags over one
 *  record, counted across every walkaround finding on the job rather than
 *  whichever one came back first. */
async function walkaroundState(
  tx: Tx,
  jobCardId: string,
): Promise<{ conditionLogged: boolean; walkaroundPhotos: number }> {
  const [row] = await tx
    .select({
      findings: sql<string>`count(distinct ${inspectionFindings.id})`,
      photos: sql<string>`count(${inspectionMedia.id})`,
    })
    .from(inspectionFindings)
    .leftJoin(
      inspectionMedia,
      and(
        eq(inspectionMedia.findingId, inspectionFindings.id),
        eq(inspectionMedia.jobCardId, inspectionFindings.jobCardId),
        isNull(inspectionMedia.deletedAt),
      ),
    )
    .where(
      and(
        eq(inspectionFindings.jobCardId, jobCardId),
        eq(inspectionFindings.category, 'Walkaround'),
        isNull(inspectionFindings.deletedAt),
      ),
    )
  return {
    conditionLogged: Number(row?.findings ?? 0) > 0,
    walkaroundPhotos: Number(row?.photos ?? 0),
  }
}

/** How many minutes past its booked start the vehicle is being checked in, or
 *  null when there is no booking to be late for — a walk-in job card, or one
 *  opened before 0120 whose appointment was deleted before the backfill ran.
 *  `checkCheckInPolicy` reads null as "not late", which is the honest answer
 *  when no slot was promised.
 *
 *  Both sides come off the job card, which is the point. This used to read
 *  `appointments` through the caller's own transaction, and that table carries
 *  `r_own`: under `own`/`assigned` scope a booking is visible only to the
 *  technician booked on it or the row's creator. A technician completing a
 *  check-in therefore found no row, got null, and the rule allowed the
 *  transition — switching the control off for precisely the principal
 *  `actorMayApprove: false` exists to stop, while the screen went on showing
 *  it. `job_cards.booked_start_at` carries the instant instead, governed by the
 *  card's own policy. See 0120.
 *
 *  No time zone at this point: the zone was applied once when the instant was
 *  stored, so lateness is a subtraction. Measured at the moment check-in
 *  completes, which is the moment the policy asks about. */
function minutesPastBookedArrival(job: { bookedStartAt: Date | string | null }): number | null {
  if (job.bookedStartAt === null) return null
  return (Date.now() - new Date(job.bookedStartAt).getTime()) / 60_000
}

/** CC-02: what the assign route writes to the three `expected_*` columns.
 *
 *  Four cases, and only the first two write anything:
 *
 *   1. the caller sent a duration and its source — recorded as sent, with the
 *      setter and the server's clock stamped beside it;
 *   2. the card has no duration yet, the garage switched auto-fill on (D-095)
 *      and its own history has a median — recorded as `suggested`;
 *   3. the card already carries a duration — left alone. A reassignment is not
 *      a re-estimate, and silently moving the number the work will be measured
 *      against is how an efficiency figure becomes unfalsifiable;
 *   4. nothing to go on — left null, and the KPI is withheld for that job.
 *
 *  The source is what the setter *declares* about where the number came from.
 *  It is not re-derived: a garage may legitimately type the standard time by
 *  hand after reading it off the screen, and refusing `manual` for a number
 *  that happens to equal the standard would be refusing the truth. */
async function resolveAssignedExpected(
  tx: Tx,
  principal: Principal,
  before: JobRow,
  body: JobAssignBody,
): Promise<Record<string, unknown>> {
  /* `now()`, not the application's clock: `expected_set_at` is the provenance
   * of a figure someone is accountable for, and 0039 and 0094 both put every
   * such stamp on the database's clock so two app servers cannot disagree. */
  const stamp = (minutes: number, source: ExpectedSource) => ({
    expectedMinutes: minutes,
    expectedSource: source,
    expectedSetBy: principal.userId,
    expectedSetAt: sql`now()`,
  })

  if (body.expected) return stamp(body.expected.minutes, body.expected.source)
  if (before.expectedMinutes !== null) return {}

  const advice = await expectedDurationFor(tx, principal, before.service)
  if (advice.autoFill === true && advice.suggestedMinutes !== null) {
    return stamp(advice.suggestedMinutes, 'suggested')
  }
  return {}
}

/** The intake columns one check-in transition writes, from the request.
 *
 *  Only the `checkin → inspection` edge carries an intake; a body that sends
 *  one on any other edge is refused (`badRequest`) rather than dropped, so a
 *  structured intake can never land on a card that is past its counter.
 *  Within the intake, a field the caller did not send leaves its column as it
 *  was, and a blank odometer (`null`) writes nothing — "not read" is not a
 *  reading of zero. */
function checkInIntakeColumns(
  intake: JobCheckInIntake | undefined,
  before: JobRow,
  to: JobStage
): CheckInIntakeColumns {
  if (!intake) return {}
  if (to !== 'inspection' || before.stage !== 'checkin') {
    throw badRequest(
      'A check-in intake is recorded only when a card at check-in moves on to inspection.',
      'intake',
    )
  }
  return {
    ...(typeof intake.odometerKm === 'number' ? { odometerKm: intake.odometerKm } : {}),
    ...(intake.fuelLevel !== undefined ? { fuelEighths: FUEL_LEVEL_EIGHTHS[intake.fuelLevel] } : {}),
    ...(intake.belongings !== undefined ? { belongings: [...intake.belongings] } : {}),
    ...(intake.addOnsAccepted !== undefined ? { addOnsAccepted: [...intake.addOnsAccepted] } : {}),
    ...(intake.reportedIssues !== undefined ? { reportedIssues: intake.reportedIssues } : {}),
  }
}

export async function loadJob(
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
