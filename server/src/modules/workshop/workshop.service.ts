/** Workshop rules: the job-card stage transition, assignment, the garage's
 *  check-in policy, and opening a job card from a kept appointment.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns rows; the route presents them. Queries live in
 *  `workshop.repository.ts`. The route has already checked the caller's
 *  `jobcards` grant before any of this runs; the checks that need the loaded
 *  card (the check-in carve-out, the QC approval) are made here, in the order
 *  the route always made them.
 *
 *  The stage move itself, the stage gates, the assignment offer and the
 *  expected-duration advice belong to other route files. They reach this
 *  service through the `WorkshopFlow` port the route passes in, so this
 *  module never imports a route.
 */
import { ulid } from 'ulid'
import {
  checkInPolicy,
  FUEL_LEVEL_EIGHTHS,
  type ArrivalCondition,
  type ArrivalSignature,
  type CheckInPolicy,
  type ExpectedSource,
  type JobAssignBody,
  type JobCheckInIntake,
  type JobStage,
} from '@salis/contract'
import {
  checkCheckInPolicy,
  checkPromisedTime,
  checkQcIndependence,
  checkStageTransition,
  isWaivableStageGate,
  JOB_GATE_EXCEPTION_GRANT,
  type checkStageGates,
} from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import type { Database } from '../../db/client'
import { orgTimeZone } from '../../db/org-timezone'
import { holdTechnician } from '../../db/technician-lock'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, forbidden, notFound, ruleViolated } from '../../http/errors'
import { hasPermission, requirePermission } from '../../security/permissions'
import { requireSodClear } from '../../security/sod'
import { recordOdometerReading } from '../../odometer'
import { resolveJobVehicle } from '../../vehicle-registry'
import { readOrgDecision } from '../../services/org-decisions'
import { assertTransition, jobCode } from '../../writers/writers'
import { assertMayAssignOthers } from './own-work'
import { assertNotCancelled } from './job-cancel.service'
import * as repo from './workshop.repository'
import type { ExpectedStamp, JobRow, TechnicianRow } from './workshop.repository'

/** The Arabic half of `checkQcIndependence`'s message. */
const OWN_REPAIR_AR = 'لا يمكن للفني الذي نفّذ الإصلاح أن يعتمد فحص جودته. يجب أن يعتمده شخص آخر.'

export type { JobRow, TechnicianRow } from './workshop.repository'

/** The intake columns a check-in writes on the card, already resolved from the
 *  request: fuel in eighths, belongings, accepted add-ons, reported issues and
 *  the odometer. Every member is optional, so a partial intake leaves the
 *  columns it does not name as they were. Same shape as `stage-gates.ts`'s
 *  `CheckInIntakeColumns`, declared here so this module imports no route. */
export interface CheckInIntake {
  odometerKm?: number
  fuelEighths?: number
  belongings?: string[]
  addOnsAccepted?: string[]
  reportedIssues?: string | null
  promisedAt?: Date
}

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** The parts of the workshop flow owned elsewhere: the status a stage
 *  projects to, the stage gates and the one stage-move writer
 *  (`stage-gates.ts`), the per-garage assign gate and the duration advice
 *  (`expected-duration.ts`), and the assignment offer
 *  (`job-assignment.service.ts`, which itself reads `loadJob` from here).
 *  Passed in by the route, so this module imports no route file and the two
 *  services do not import each other. */
export interface WorkshopFlow {
  statusForStage: Partial<Record<JobStage, string>>
  checkStageGates(
    tx: Tx,
    orgId: string,
    job: Pick<JobRow, 'id'>,
    from: JobStage,
    to: JobStage,
    intake?: CheckInIntake,
  ): Promise<ReturnType<typeof checkStageGates>>
  moveStage(
    tx: Tx,
    principal: Principal,
    before: JobRow,
    to: JobStage,
    options: { reason?: string | null; meta: AuditMeta; intake?: CheckInIntake },
  ): Promise<{ before: JobRow; after: JobRow }>
  assertMayAssign(tx: Tx, principal: Principal): Promise<void>
  expectedDurationFor(
    tx: Tx,
    principal: Principal,
    service: string,
  ): Promise<{ autoFill: boolean | null; suggestedMinutes: number | null }>
  offerAssignment(tx: Tx, principal: Principal, job: JobRow, tech: TechnicianRow): Promise<unknown>
}

/* ──────────────────────────────────────────────────────────── loading */

/** One live job card by id or code, optionally locked; 404 when none. Also
 *  read by the QC-results and job-assignment routes. */
export async function loadJob(tx: Tx, ref: string, options: { forUpdate?: boolean } = {}): Promise<JobRow> {
  const row = await repo.findJob(tx, ref, options.forUpdate ?? false)
  if (!row) throw notFound('Job card')
  return row
}

/** The user behind a technician assignment, or null when the job is
 *  unassigned or the technician row carries no user mapping. Looked up under
 *  the caller's RLS context, like everything else in this module. */
async function assignedTechUserId(tx: Tx, assignedTechId: string | null): Promise<string | null> {
  if (!assignedTechId) return null
  const tech = await repo.findTechnicianUserId(tx, assignedTechId)
  return tech?.userId ?? null
}

/* ──────────────────────────────────────────────────────────── check-in */

/** The garage's effective check-in policy (CC-09). Every flag is a
 *  `workshop.*` org decision with no default, so an unset key is "off" — a
 *  garage that was never asked the question is not held to the answer. Read by
 *  `GET /workshop/check-in-policy` for the screen and by the
 *  `checkin → inspection` transition for the gate, from this one place so the
 *  two cannot disagree. */
export async function readCheckInPolicy(tx: Tx, orgId: string): Promise<CheckInPolicy> {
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
  const row = await repo.countWalkaround(tx, jobCardId)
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

/* ────────────────────────────────────────────────────────── transition */

/** Moves one job card to `to`: the row lock, the stage edge, the QC
 *  independence and SOD checks, the check-in policy, the stage gates and the
 *  move itself, all in the caller's transaction. */
export async function transitionJob(
  db: Database,
  tx: Tx,
  principal: Principal,
  id: string,
  input: { to: JobStage; reason?: string | null; intake?: JobCheckInIntake; exception?: { reason: string } },
  flow: WorkshopFlow,
  meta: AuditMeta = {},
): Promise<{ before: JobRow; after: JobRow }> {
  const before = await loadJob(tx, id, { forUpdate: true })
  /* The P1-5 carve-out the route opened is for completing check-in only. The
   * stage graph also allows `inspection` from `estimate` (sending a quote back
   * for another look), which is not intake, so that move is held to `e`. */
  if (input.to === 'inspection' && before.stage !== 'checkin') {
    requirePermission(principal, 'jobcards', 'e')
  }
  /* And the route's carve-out for `repair` is for failing QC only: `estimate ->
   * repair` is the work starting, which `a` does not carry. */
  if (input.to === 'repair' && before.stage !== 'qc') {
    requirePermission(principal, 'jobcards', 'e')
  }
  assertNotCancelled(before)
  /* An exception is a manager's act of its own, so the grant is checked even
   * when the gate would have passed; and it exists on two edges only. */
  if (input.exception) {
    requirePermission(principal, JOB_GATE_EXCEPTION_GRANT.module, JOB_GATE_EXCEPTION_GRANT.action)
    const edge = `${before.stage}>${input.to}`
    if (edge !== 'checkin>inspection' && edge !== 'inspection>estimate') {
      throw badRequest('An exception applies only to an incomplete check-in or inspection.', 'exception')
    }
  }
  const failure = checkStageTransition(before.stage as JobStage, input.to)
  if (failure) throw ruleViolated(failure.message, failure.field)
  /* The board status is a projection of the stage; the stage check above
   * already decided the move, so this only fires if the projection and
   * `JOB_STATUS_TRANSITIONS` ever disagree (or the row carries a status the
   * table does not know) — a backstop, never a second opinion. */
  const nextStatus = flow.statusForStage[input.to] ?? before.status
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
  if (input.to === 'delivery' && before.stage === 'qc') {
    requirePermission(principal, 'jobcards', 'a')
    /* F-015: `assigned_tech_id` holds a `technicians.id`, and the actor is
     * a *user* id — comparing the two could never match, so this check was
     * dead and only the audit-trail check below fired. The assignment is
     * resolved through `technicians.user_id` before the comparison. */
    const conflictFound = checkQcIndependence({
      actorUserId: principal.userId,
      performedByUserId: await assignedTechUserId(tx, before.assignedTechId),
    })
    if (conflictFound) throw forbidden({ en: conflictFound.message, ar: OWN_REPAIR_AR })
    await requireSodClear(db, tx, principal, {
      activity: 'Pass quality check',
      entity: 'job_card',
      entityId: before.id,
      ...meta,
    })
  }

  /* CC-09: completing check-in (`checkin → inspection`) honours the
   * garage's check-in policy. The decision itself is the contract's pure
   * `checkCheckInPolicy`, so the screen and this service cannot drift and
   * the rule is tested without a database; everything here is the facts it
   * judges. The screen blocks on the same two walkaround flags, but this
   * is the gate a direct API call cannot skip.
   *
   * "Approved" for a late arrival means a principal holding `jobcards:a`
   * completed the check-in: the transition's audit row already names them
   * and carries the reason they typed, so the approval is on the record
   * without a second queue to clear. */
  if (input.to === 'inspection') {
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
  /* The structured intake belongs to the check-in edge alone (0173). On any
   * other it is a request to write a check-in onto a card that is past its
   * counter — refused, never quietly dropped. Resolved before the gate, which
   * counts what this request is about to record. */
  const intake = checkInIntakeColumns(input.intake, before, input.to)
  const gate = await flow.checkStageGates(tx, principal.orgId, before, before.stage as JobStage, input.to, intake)
  /* Only `exception` waives, and only a step left unrecorded. The ordinary
   * `reason` is a note and is never consulted here. */
  const waived = gate && input.exception && isWaivableStageGate(gate.field) ? gate : null
  if (gate && !waived) throw ruleViolated(gate.message, gate.field, gate.messages)
  /* The odometer goes through the one writer of `odometer_readings` and the
   * one mover of `vehicles.mileage_km` (CC-04, `odometer.ts`) — against the
   * vehicle the *card* is linked to, which the caller never names. A
   * rollback without a supervisor's override throws here, and takes the
   * whole transition with it: no stage move, no intake columns, no reading.
   * A card opened from a label alone has no vehicle to move, so its reading
   * stays on the card and the audit row says so. */
  if (typeof input.intake?.odometerKm === 'number' && before.vehicleId) {
    await recordOdometerReading(tx, principal, {
      vehicleId: before.vehicleId,
      jobCardId: before.id,
      source: 'checkin',
      km: input.intake.odometerKm,
      override: input.intake.odometerOverride ?? null,
    })
  }

  const moved = await flow.moveStage(tx, principal, before, input.to, {
    reason: input.reason ?? null,
    meta,
    intake,
  })
  if (waived && input.exception) {
    await writeAudit(tx, {
      actor: principal,
      action: 'override',
      entity: 'job_card',
      entityId: before.id,
      before: { stage: before.stage },
      after: { stage: moved.after.stage, gate: waived.field, waived: waived.message },
      reason: input.exception.reason,
      ...meta,
    })
  }
  if (input.intake?.signature) {
    await recordArrivalSignoff(tx, principal, moved.after, input.intake.signature, meta)
  }
  return moved
}

/** Stores the customer's signature with a copy of the condition it covers, read
 *  from the card and its walkaround as they stand inside this transaction — not
 *  from what the caller says they are. The audit row names the card and the
 *  time only: the log cannot be changed, so it holds nothing an erasure must
 *  be able to reach. */
async function recordArrivalSignoff(
  tx: Tx,
  principal: Principal,
  job: JobRow,
  signature: ArrivalSignature,
  meta: AuditMeta,
): Promise<void> {
  const damage = await repo.checkInDamage(tx, job.id)
  const walkaround = await repo.countWalkaround(tx, job.id)
  const condition: ArrivalCondition = {
    odometerKm: job.odometerKm,
    fuelEighths: job.fuelEighths,
    belongings: job.belongings ?? [],
    reportedIssues: job.reportedIssues,
    damage,
    photoCount: Number(walkaround?.photos ?? 0),
    photoMarks: Number(walkaround?.marks ?? 0),
  }
  const row = await repo.insertArrivalSignoff(tx, {
    id: ulid(),
    orgId: job.orgId,
    branchId: job.branchId,
    jobCardId: job.id,
    signedByName: signature.signedByName,
    signatureSvgPath: signature.svgPath,
    agreedAt: new Date(),
    condition,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'arrival_signoff',
    entityId: row.id,
    after: { jobCardId: job.id, agreedAt: row.agreedAt },
    ...meta,
  })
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
  to: JobStage,
): CheckInIntake {
  if (!intake) return {}
  if (to !== 'inspection' || before.stage !== 'checkin') {
    throw badRequest(
      'A check-in intake is recorded only when a card at check-in moves on to inspection.',
      'intake',
    )
  }
  const promisedAt = intake.promisedAt === undefined ? undefined : new Date(intake.promisedAt)
  if (promisedAt) {
    const failure = checkPromisedTime(promisedAt, new Date())
    if (failure) throw ruleViolated(failure.message, 'intake.promisedAt')
  }
  return {
    ...(typeof intake.odometerKm === 'number' ? { odometerKm: intake.odometerKm } : {}),
    ...(intake.fuelLevel !== undefined ? { fuelEighths: FUEL_LEVEL_EIGHTHS[intake.fuelLevel] } : {}),
    ...(intake.belongings !== undefined ? { belongings: [...intake.belongings] } : {}),
    ...(intake.addOnsAccepted !== undefined ? { addOnsAccepted: [...intake.addOnsAccepted] } : {}),
    ...(intake.reportedIssues !== undefined ? { reportedIssues: intake.reportedIssues } : {}),
    ...(promisedAt ? { promisedAt } : {}),
  }
}

/* ──────────────────────────────────────────────────────────── assignment */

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
  flow: WorkshopFlow,
): Promise<ExpectedStamp | null> {
  /* The repository stamps `expected_set_at` with the database's `now()`. */
  const stamp = (minutes: number, source: ExpectedSource): ExpectedStamp => ({
    minutes,
    source,
    setBy: principal.userId,
  })

  if (body.expected) return stamp(body.expected.minutes, body.expected.source)
  if (before.expectedMinutes !== null) return null

  const advice = await flow.expectedDurationFor(tx, principal, before.service)
  if (advice.autoFill === true && advice.suggestedMinutes !== null) {
    return stamp(advice.suggestedMinutes, 'suggested')
  }
  return null
}

/** Assigns the job `id` to a technician and, per CC-02, records the expected
 *  duration; files the assignment offer (CC-03) and the audit row. */
export async function assignJob(
  tx: Tx,
  principal: Principal,
  id: string,
  body: JobAssignBody,
  flow: WorkshopFlow,
  meta: AuditMeta = {},
): Promise<JobRow> {
  /* CC-02: the per-garage role gate, before anything is read or written. */
  await flow.assertMayAssign(tx, principal)
  const before = await loadJob(tx, id)
  /* After the load, so a card the caller cannot see is still absent. */
  assertMayAssignOthers(principal)
  assertNotCancelled(before)
  /* The technician is looked up under the caller's own RLS context, so a
   * job cannot be assigned to someone in another organization by id. */
  const tech = await repo.findTechnician(tx, body.techId)
  if (!tech || !(await holdTechnician(tx, tech.id))) throw notFound('Technician')

  const expected = await resolveAssignedExpected(tx, principal, before, body, flow)

  const after = await repo.updateAssignment(
    tx,
    before,
    { assignedTechId: tech.id, updatedBy: principal.userId },
    expected,
  )
  if (!after) throw conflict('This job changed since you loaded it.')

  /* CC-03: assigning is an *offer* the technician answers — accepted,
   * rejected (back to the pool) or change_requested. Filed in this
   * transaction, so an offer cannot exist for an assignment that did not
   * commit; the outgoing offer is superseded, never deleted. */
  await flow.offerAssignment(tx, principal, after, tech)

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
    ...meta,
  })
  return after
}

/* ─────────────────────────────────────────────── job card from appointment */

/** What opening a job card from an appointment still needs from the caller. */
export interface AppointmentJobCardInput {
  service: JobRow['service']
  priority?: JobRow['priority']
  complaint?: string
}

/** Opens a job card from a kept appointment and marks the appointment
 *  completed. The rules are written beside `POST /appointments/:id/job-card`
 *  in the route. */
export async function openJobCardFromAppointment(
  tx: Tx,
  principal: Principal,
  id: string,
  input: AppointmentJobCardInput,
  meta: AuditMeta = {},
): Promise<JobRow> {
  const appointment = await repo.lockAppointment(tx, id)
  if (!appointment) throw notFound('Appointment')

  if (appointment.status === 'cancelled' || appointment.status === 'no-show') {
    throw ruleViolated(
      `A ${appointment.status} appointment was not kept, so no job card can be opened from it.`,
      'status',
    )
  }

  const existing = await repo.findJobCodeForAppointment(tx, appointment.id)
  if (existing) {
    throw conflict(`This appointment already opened job card ${existing.code}.`)
  }

  /* A booking taken without picking a registered car still carries its
   * plate: the card links to the register by it, or registers it
   * (`vehicle-registry.ts`), instead of opening against the label alone.
   * It never makes the booking's customer the car's owner, whether the car was
   * in the register or is added now: the plate is the booker's word, and a
   * customer books in the portal for themselves. */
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
    }, { adoptOwner: false }))

  /* The booked technician carries over when there was one, unless they have
   * been removed since: then the card waits for someone else. */
  const booked = appointment.technicianId
  const assignedTechId = booked && (await holdTechnician(tx, booked)) ? booked : null

  const jobId = ulid()
  const code = jobCode()
  const timeZone = await orgTimeZone(tx, principal.orgId)
  const job = await repo.insertJobCardFromSlot(
    tx,
    {
      id: jobId,
      orgId: principal.orgId,
      branchId: appointment.branchId ?? principal.branchId,
      code,
      appointmentId: appointment.id,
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
      service: input.service,
      /* The start of the stage machine, always. */
      status: 'pending',
      stage: 'checkin',
      priority: input.priority ?? 'medium',
      assignedTechId,
      /* The appointment's own words, kept where a technician will read
       * them, since they cannot be mapped into `service`. */
      complaint: input.complaint ?? appointment.serviceLabel,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    },
    { scheduledDate: appointment.scheduledDate, startMinute: appointment.startMinute, timeZone },
  )
  if (!job) throw notFound('Job card')

  /* The booking is done; the work is now the job card's to track. The
   * refusals above keep their own words (a not-kept booking, a second job
   * card); the table is the backstop for any other state. Same-state is
   * allowed, so a booking already marked completed without a job card
   * (before this route was the only way in) can still open one. */
  assertTransition('appointment', appointment.status, 'completed')
  const closed = await repo.completeAppointment(tx, appointment, principal.userId)
  if (!closed) throw conflict('This appointment changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'job_card',
    entityId: jobId,
    after: job,
    reason: `opened from appointment ${appointment.plate} ${appointment.timeLabel}`,
    ...meta,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'appointment',
    entityId: appointment.id,
    before: { status: appointment.status, jobCardId: null },
    after: { status: closed.status, jobCardId: jobId, jobCardCode: job.code },
    reason: 'kept — job card opened',
    ...meta,
  })
  return job
}
