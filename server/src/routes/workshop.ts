/** Job-card lifecycle: stage transitions and assignment.
 *
 *  The stepper in the UI is a convenience. The state machine is here, so a
 *  direct API call cannot skip a gate that the screen would have blocked.
 *
 *  The rules live in `modules/workshop/workshop.service.ts` and the queries in
 *  `modules/workshop/workshop.repository.ts`; this file is the HTTP side.
 */
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { jobAssignBody, jobCancelBody, jobPayerBody, jobPriority, jobService, jobTransitionBody } from '@salis/contract'
import { JOB_CANCEL_GRANT, mayCloseJobByHand } from '@salis/contract/rules'
import { withTenant } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { recordTrigger } from '../ai/triggers'
import { metaOf, principalOf } from '../http/context'
import { collectionByKey } from '../registry'
import { hasPermission, requirePermission } from '../security/permissions'
import { requireStaff } from '../security/staff'
import { presentRow, type RouteDeps } from './collections'
/* CC-02: the role gate and the duration advice live in their own module, so
 * this file gains two call sites rather than a block of new logic. */
import { assertMayAssign, expectedDurationFor } from '../modules/expected-duration/expected-duration.service'
import { events } from '../notifications/events'
import { announceServiceMove } from '../notifications/service-moves'
import { offerAssignment } from '../modules/workshop/job-assignment.service'
import { STATUS_FOR_STAGE, checkJobStageGates, moveJobStage } from '../modules/stage-gates/stage-gates.service'
import { cancelJob, readCancellation } from '../modules/workshop/job-cancel.service'
import * as workshop from '../modules/workshop/workshop.service'
import { assertMayPromiseTime } from '../modules/workshop/own-work'
import type { WorkshopFlow } from '../modules/workshop/workshop.service'
import { presentPayer, setJobPayer } from '../services/jobcore/payer'

function def() {
  const found = collectionByKey('jobs')
  if (!found) throw new Error('collection "jobs" is not registered')
  return found
}

/* The status projection moved to the stage gates (`modules/stage-gates/`)
 * with the move itself, so the automatic moves write exactly what this route
 * writes. Re-exported for the tests that pin it here. */
export { STATUS_FOR_STAGE }

/** The parts of the workshop flow the service needs from other route files. */
const workshopFlow: WorkshopFlow = {
  statusForStage: STATUS_FOR_STAGE,
  checkStageGates: checkJobStageGates,
  moveStage: moveJobStage,
  assertMayAssign,
  expectedDurationFor,
  offerAssignment,
}

export function registerWorkshopRoutes(app: FastifyInstance, deps: RouteDeps): void {
  /* Job core C1: who pays for this job card (retail · fleet · insurance). */
  app.get('/jobs/:id/payer', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) => presentPayer(await workshop.loadJob(tx, id)))
  })

  app.put('/jobs/:id/payer', async (request) => {
    const principal = principalOf(request)
    requireStaff(principal)
    requirePermission(principal, 'jobcards', 'e')
    const parsed = jobPayerBody.safeParse(request.body ?? {})
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Invalid payer.', issue?.path.join('.'))
    }
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, async (tx) =>
      setJobPayer(tx, principal, await workshop.loadJob(tx, id, { forUpdate: true }), parsed.data, metaOf(request)),
    )
  })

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
       * loaded, in the service - `repair` is also reachable from `estimate`,
       * which is starting the work rather than judging it and stays on `e`.
       * Same shape as the `inspection` carve-out above, for the same reason:
       * the from-stage is not known until the row is read. */
      if (
        !hasPermission(principal, 'jobcards', 'a') &&
        !hasPermission(principal, 'jobcards', 'e')
      ) {
        requirePermission(principal, 'jobcards', 'e')
      }
    } else {
      requirePermission(principal, 'jobcards', parsed.data.to === 'delivery' || parsed.data.to === 'closed' ? 'a' : 'e')
    }
    if (parsed.data.intake?.promisedAt !== undefined) assertMayPromiseTime(principal)
    /* And only advisors and managers (and the owner) close by hand: the QC
     * inspector holds `a` to pass QC, not to sign the job off. */
    if (parsed.data.to === 'closed' && !mayCloseJobByHand(principal.role)) {
      throw forbidden({
        en: 'Only an advisor or a manager can close a job card by hand.',
        ar: 'لا يغلق بطاقة العمل يدويًا إلا مستشار خدمة أو مدير.',
      })
    }
    const { id } = request.params as { id: string }

    /* The checks that need the loaded card — the P1-5 carve-out is for
     * completing check-in only, the QC approval, the check-in policy and the
     * stage gates — are made by the service, under the row lock. */
    const moved = await withTenant(deps.db, principal, async (tx) => {
      const result = await workshop.transitionJob(
        deps.db,
        tx,
        principal,
        id,
        { to: parsed.data.to, reason: parsed.data.reason, intake: parsed.data.intake, exception: parsed.data.exception },
        workshopFlow,
        metaOf(request),
      )
      /* AI3: the outbox row for `job.stage_changed` commits with the
       * transition itself, so the two cannot come apart. */
      await recordTrigger(request, tx, principal, 'job.stage_changed', id)
      return result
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

  /** `POST /jobs/:id/cancel` — withdraws a card opened by mistake, with a
   *  reason. `jobcards:d`, the grant that already removes a card: cancelling
   *  takes it off the floor as finally as deleting it, and leaves the record. */
  app.post('/jobs/:id/cancel', async (request) => {
    const principal = principalOf(request)
    requirePermission(principal, JOB_CANCEL_GRANT.module, JOB_CANCEL_GRANT.action)
    const parsed = jobCancelBody.safeParse(request.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      throw badRequest(issue?.message ?? 'Expected { reason }.', issue?.path.join('.') || 'reason')
    }
    const { id } = request.params as { id: string }
    const after = await withTenant(deps.db, principal, (tx) =>
      cancelJob(tx, principal, id, parsed.data.reason, metaOf(request)),
    )
    return presentRow(def(), principal, after as Record<string, unknown>)
  })

  /** `GET /jobs/:id/cancellation` — the reason, who and when, for the staff who
   *  can see the card. The reason is the workshop's own note, so a customer or
   *  a supplier is refused. */
  app.get('/jobs/:id/cancellation', async (request) => {
    const principal = principalOf(request)
    if (principal.scope === 'self' || principal.scope === 'external') {
      throw forbidden({
        en: 'The reason a job card was cancelled is read by workshop staff.',
        ar: 'سبب إلغاء بطاقة العمل متاح لموظفي الورشة فقط.',
      })
    }
    requirePermission(principal, 'jobcards', 'v')
    const { id } = request.params as { id: string }
    return withTenant(deps.db, principal, (tx) => readCancellation(tx, id))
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

    const after = await withTenant(deps.db, principal, (tx) =>
      workshop.assignJob(tx, principal, id, parsed.data, workshopFlow, metaOf(request)),
    )
    return presentRow(def(), principal, after as Record<string, unknown>)
  })

  /** `GET /workshop/check-in-policy` — the effective per-garage check-in
   *  policy (CC-09). Read by the check-in screen; customers and suppliers are
   *  refused, and any workshop staff who can view job cards may read it. */
  app.get('/workshop/check-in-policy', async (request) => {
    const principal = principalOf(request)
    if (principal.scope === 'self' || principal.scope === 'external') {
      throw forbidden({
        en: 'Workshop check-in policy is read by workshop staff.',
        ar: 'سياسة استقبال المركبات في الورشة متاحة لموظفي الورشة فقط.',
      })
    }
    requirePermission(principal, 'jobcards', 'v')

    return withTenant(deps.db, principal, (tx) => workshop.readCheckInPolicy(tx, principal.orgId))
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

    const job = await withTenant(deps.db, principal, (tx) =>
      workshop.openJobCardFromAppointment(tx, principal, id, parsed.data, metaOf(request)),
    )
    const created = presentRow(def(), principal, job as Record<string, unknown>)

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
