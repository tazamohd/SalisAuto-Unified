/** Job cards — the central workshop entity (`DATA_MODEL.md` §JOBS).
 *
 *  The design's `st` values are the operational statuses the board shows; the
 *  handoff's stage list is the workflow the job walks through. Both are
 *  modelled: `status` for the board, `stage` for the gate machine, because a
 *  gate cannot be skipped and the board must still say `in_progress`. */
import { z } from 'zod'
import { isoDateTime, nonEmpty, plate, plateOther, ulid } from '../primitives'
import { arrivalSignature } from './arrivalSignoff'
import { appRow } from './common'
import { odometerOverride } from './odometer'

export const jobStatus = z.enum(['pending', 'in_progress', 'completed', 'delivered', 'cancelled'])
export type JobStatus = z.infer<typeof jobStatus>

/** The job board status (enforced by `checkTransition('jobStatus', …)`).
 *
 *  Not a lifecycle of its own: it is the projection of the stage machine below
 *  through `STATUS_FOR_STAGE` in `server/src/routes/workshop.ts`, and it moves
 *  only when the stage does (`POST /jobs/:id/transition`). The update schema
 *  carries no status, and a consistency test proves every stage edge projects
 *  onto an edge here. `delivered` is final. `cancelled` is the one status the
 *  stage does not project: only `POST /jobs/:id/cancel` writes it, the stage
 *  stays where the card was, and it is final, so a cancelled job is never
 *  revived. */
export const JOB_STATUS_TRANSITIONS: Readonly<Record<JobStatus, readonly JobStatus[]>> = {
  pending: ['in_progress', 'cancelled'],
  in_progress: ['completed', 'cancelled'],
  completed: ['delivered'],
  delivered: [],
  cancelled: [],
}

export const jobStage = z.enum([
  'checkin',
  'inspection',
  'estimate',
  'repair',
  'qc',
  'delivery',
  'invoiced',
  'closed',
])
export type JobStage = z.infer<typeof jobStage>

/** The stage machine. A transition not listed here is refused with 422 — the
 *  client's stepper is a convenience, this is the rule. */
export const JOB_STAGE_TRANSITIONS: Readonly<Record<JobStage, readonly JobStage[]>> = {
  checkin: ['inspection'],
  inspection: ['estimate'],
  estimate: ['repair', 'inspection'],
  /* repair → estimate: work found mid-repair goes back to the customer as a
   * supplementary estimate before it is done (workshop flow, phase 2). */
  repair: ['qc', 'estimate'],
  qc: ['delivery', 'repair'],
  delivery: ['invoiced'],
  invoiced: ['closed'],
  closed: [],
}

export function canTransition(from: JobStage, to: JobStage): boolean {
  return JOB_STAGE_TRANSITIONS[from].includes(to)
}

export const jobPriority = z.enum(['low', 'medium', 'high', 'urgent'])
export type JobPriority = z.infer<typeof jobPriority>

export const jobService = z.enum([
  'maintenance',
  'repair',
  'diagnostic',
  'inspection',
  'tire_service',
  'body_paint',
  'ac_service',
  'oil_change',
])

/** The structured vehicle identity a job card carries beside its label.
 *
 *  `vehicleLabel` stays the one line the board, the search and every print
 *  shows ("Toyota Camry 2.5 2022"); these are its parts, so a report can group
 *  by brand or year without parsing a string. The form composes the label from
 *  them; a caller that only has a label (the appointment hand-off, the AI
 *  tool) may leave them out. The odometer is the reading *at check-in*, in
 *  whole kilometres — the vehicle record's `mileageKm` is the car's latest
 *  known reading, which this one may later become. */
export const VEHICLE_YEAR_MIN = 1950
/** One model year ahead is sold before the calendar catches up. */
export const vehicleYearMax = () => new Date().getFullYear() + 1
export const vehicleYear = z
  .number()
  .int()
  .min(VEHICLE_YEAR_MIN)
  .refine((year) => year <= vehicleYearMax(), 'The model year cannot be further ahead than next year.')
export const odometerKm = z.number().int().min(0).max(9_999_999)

/** The one line a vehicle is shown as, from its parts: `"Toyota Camry 2.5 GLE
 *  2022"`. Empty parts are left out. Used by the app to compose the label it
 *  sends and by the server to fill a label a caller left out, so the two never
 *  disagree about the spacing. */
export function composeVehicleLabel(parts: {
  brand?: string | null
  series?: string | null
  model?: string | null
  year?: number | string | null
}): string {
  return [parts.brand, parts.series, parts.model, parts.year]
    .map((part) => (part === undefined || part === null ? '' : String(part).trim()))
    .filter(Boolean)
    .join(' ')
}

export const jobCardCreate = z.object({
  customerId: ulid.optional(),
  customerName: nonEmpty.max(160),
  vehicleId: ulid.optional(),
  /** The plate, for a car not picked from the register. Never a column: the
   *  writer finds the registered vehicle on its plate key (`drizzle/0185`) —
   *  or registers it, when the caller may add vehicles — and stores the link
   *  in `vehicleId`. Ignored when `vehicleId` is sent. */
  vehiclePlate: plate.optional(),
  plateOther,
  vehicleLabel: nonEmpty.max(120),
  vehicleBrand: nonEmpty.max(60).optional(),
  /* `nullable`: the update is `partial()` of this shape and a PATCH is JSON,
   * which drops `undefined` — so clearing a series on an edit (or switching
   * brands, which clears it) has to be sent as `null` to reach the row. */
  vehicleSeries: z.string().trim().max(80).nullable().optional(),
  vehicleModel: z.string().trim().max(60).nullable().optional(),
  vehicleYear: vehicleYear.optional(),
  odometerKm: odometerKm.optional(),
  /** Carried when the check-in reading is a rollback; never a column — the
   *  writer records it on `odometer_readings` and strips it from the row. */
  odometerOverride: odometerOverride.optional(),
  service: jobService,
  status: jobStatus.default('pending'),
  stage: jobStage.default('checkin'),
  priority: jobPriority.default('medium'),
  assignedTechId: ulid.optional(),
  complaint: z.string().max(4000).optional(),
})

/** A general edit may change who and what the job is for — never where it is in
 *  the workflow. `stage` and `status` move only through `POST /jobs/:id/transition`,
 *  which runs the state machine, the QC approval gate and the segregation-of-duties
 *  check. Leaving them on the generic PATCH was a live bypass: any role with
 *  `jobcards:e` could send `{ stage: 'delivery' }` and walk a car past QC without
 *  a repair, past the SOD control, and into a `completed` status the transition
 *  route would have refused. Omitting them here is the fix — a `stage` key on a
 *  PATCH is now ignored, not obeyed. `qcPassedBy` was never in this shape and
 *  cannot be sent. */
export const jobCardUpdate = jobCardCreate
  .partial()
  .omit({ stage: true, status: true })
  /** The time the customer was told, changed or withdrawn (`null`) after
   *  check-in. On the edit only: a card is opened before anything is promised,
   *  and the first promise is recorded with the check-in's intake. */
  .extend({ promisedAt: isoDateTime.nullable().optional() })

/** Whether a role's data scope is its own work only — a technician. Such a
 *  caller moves the work along (stages, timer, work lines, the answer to an
 *  offer) but does not run the desk: it neither edits the card nor says who
 *  does the job. */
export const isOwnWorkScope = (scope: string | null | undefined) => scope === 'own' || scope === 'assigned'

/** The fields an own-work caller may send on the general edit. Empty on
 *  purpose: every technician screen writes through its own route, and none of
 *  them sends `PATCH /jobs/:id`. A field joins this list only when a
 *  technician screen needs it. */
export const OWN_WORK_JOB_FIELDS: readonly string[] = []

/* ── Check-in intake (the structured half of `checkin → inspection`) ──────── */

/** The five fuel levels the check-in board offers, in eighths of a tank — the
 *  unit `vehicles.fuel_eighths` and the loaner register already use, so a
 *  reading taken at the counter can be compared with one taken later. `empty`
 *  is a real reading (the car arrived dry), not "not recorded", which is what
 *  a null column means. */
export const FUEL_LEVELS = ['empty', 'quarter', 'half', 'three_quarter', 'full'] as const
export const fuelLevel = z.enum(FUEL_LEVELS)
export type FuelLevel = z.infer<typeof fuelLevel>
export const FUEL_LEVEL_EIGHTHS: Readonly<Record<FuelLevel, number>> = {
  empty: 0,
  quarter: 2,
  half: 4,
  three_quarter: 6,
  full: 8,
}
export const FUEL_EIGHTHS_MAX = 8

/** The personal belongings the check-in board lets a receiver tick, by stable
 *  key — the label is the screen's to translate. */
export const CHECK_IN_BELONGINGS = [
  'sunglasses',
  'phone_charger',
  'documents',
  'spare_key',
  'gps_device',
] as const
export const checkInBelonging = z.enum(CHECK_IN_BELONGINGS)
export type CheckInBelonging = z.infer<typeof checkInBelonging>

/** What the check-in screen records when it completes a card's intake. Sent on
 *  `POST /jobs/:id/transition` as `intake`, read only for `checkin →
 *  inspection`. Every field is optional so a card with nothing read yet can
 *  still be checked in; what is sent is stored, and nothing is inferred from
 *  what is not.
 *
 *  The vehicle is deliberately absent: the reading is taken against the
 *  vehicle the job card is linked to (`job_cards.vehicle_id`), never one the
 *  caller names — two of a customer's cars can share a label, and a browser
 *  selection must not choose whose mileage moves. */
export const jobCheckInIntake = z.object({
  /** The odometer at check-in in whole kilometres. `null` or omitted is a
   *  blank reading — nothing is recorded and the vehicle's mileage is left
   *  alone — where `0` is a real reading, recorded through the same policy
   *  (CC-04) as any other. */
  odometerKm: odometerKm.nullable().optional(),
  /** Carried when the reading is a rollback, as on job-card creation. */
  odometerOverride: odometerOverride.optional(),
  fuelLevel: fuelLevel.optional(),
  belongings: z.array(checkInBelonging).max(CHECK_IN_BELONGINGS.length).optional(),
  /** The customer's own words about the problem, in the receiver's typing.
   *  Kept beside the booking's `complaint` rather than over it. */
  reportedIssues: z.string().max(4000).optional(),
  /** The service packages the customer accepted at the counter, by name. */
  addOnsAccepted: z.array(z.string().trim().min(1).max(160)).max(20).optional(),
  /** When the customer was told the car will be ready. A person's promise, not
   *  CC-08's computed `etaAt`. Judged by `checkPromisedTime`. */
  promisedAt: isoDateTime.optional(),
  /** The customer's signature on the car's condition as it is recorded here
   *  (0199). Optional: a car left with its keys in the drop box is still
   *  checked in, and the card then says nobody signed. */
  signature: arrivalSignature.optional(),
})
export type JobCheckInIntake = z.infer<typeof jobCheckInIntake>

/** The intake as the job presenter returns it — what the card holds, null or
 *  empty where nothing was recorded. */
export const jobCheckInIntakeRow = z.object({
  fuelEighths: z.number().int().min(0).max(FUEL_EIGHTHS_MAX).nullable(),
  belongings: z.array(checkInBelonging),
  addOnsAccepted: z.array(z.string()),
  reportedIssues: z.string().nullable(),
  promisedAt: z.string().nullable(),
})
export type JobCheckInIntakeRow = z.infer<typeof jobCheckInIntakeRow>

export const jobTransitionBody = z.object({
  to: jobStage,
  reason: z.string().max(500).optional(),
  /** Read only on `checkin → inspection`, the one transition that *is* the
   *  intake; on any other edge it is refused rather than ignored, so a
   *  structured intake never lands on a card that is already past its
   *  counter. */
  intake: jobCheckInIntake.optional(),
  /** Moving on although the check-in or the inspection is incomplete. Its own
   *  field with its own reason, never read from `reason`: an ordinary reason
   *  is a note, and must not waive a gate. The server takes it only from a
   *  caller holding `JOB_GATE_EXCEPTION_GRANT` and records it as a separate
   *  audit entry. */
  exception: z.object({ reason: z.string().trim().min(1).max(500) }).strict().optional(),
})
export type JobTransitionBody = z.infer<typeof jobTransitionBody>

/** `POST /jobs/:id/cancel` — withdrawing a card opened by mistake. The reason
 *  is required and is kept on the audit entry. */
export const jobCancelBody = z.object({ reason: z.string().trim().min(1).max(500) }).strict()
export type JobCancelBody = z.infer<typeof jobCancelBody>

/** `GET /jobs/:id/cancellation` — why a cancelled card was cancelled, by whom
 *  and when, as its audit entry records it. */
export const jobCancellation = z.object({
  reason: z.string().nullable(),
  cancelledAt: z.string(),
  cancelledByName: z.string().nullable(),
})
export type JobCancellation = z.infer<typeof jobCancellation>

/* ── CC-02: expected duration on the job card ─────────────────────────────── */

/** Where a job card's expected duration came from. Recorded, not inferred — a
 *  number read off the canned job's standard time and a number the advisor
 *  typed are the same integer, and only this column tells them apart when the
 *  efficiency figure is later questioned.
 *
 *  - `manual` — typed by whoever assigned the job.
 *  - `standard` — taken from the canned job's `standard_minutes` (0106).
 *  - `suggested` — taken from the median net time of the garage's own
 *    completed jobs of that service (`suggestedExpectedMinutes`). */
export const expectedSource = z.enum(['manual', 'standard', 'suggested'])
export type ExpectedSource = z.infer<typeof expectedSource>

/** Minutes a garage will accept as an expected duration. The bounds mirror
 *  `EXPECTED_MINUTES_MIN`/`MAX` in `rules/technician-kpis.ts` and the CHECK in
 *  drizzle/0106; zero is refused rather than stored as "not stated", which is
 *  what `null` is for. */
export const expectedMinutes = z.number().int().min(1).max(1440)

/** An expected duration as it is sent: the minutes and where they came from,
 *  in one object.
 *
 *  Nested rather than two sibling optional fields, so the pairing is
 *  structural: a minute count with no source would leave the efficiency figure
 *  unexplainable, and a source with no count says nothing. A `refine` across
 *  two optionals would enforce the same rule and turn the body into a
 *  `ZodEffects`, which `server/src/ai/tools.ts` cannot merge — the shape is the
 *  better guard anyway. */
export const jobExpectedDuration = z.object({
  minutes: expectedMinutes,
  source: expectedSource,
})
export type JobExpectedDuration = z.infer<typeof jobExpectedDuration>

/** `POST /jobs/:id/assign` — the technician, and the expected duration whoever
 *  assigns the job sets at the same moment.
 *
 *  `expected` is optional: omitted, the garage's `workshop.expectedDuration*`
 *  decisions govern whether the median of its own net times is auto-filled —
 *  see `server/src/routes/workshop.ts`. Who may send any of this is D-094. */
export const jobAssignBody = z.object({
  techId: ulid,
  expected: jobExpectedDuration.optional(),
})
export type JobAssignBody = z.infer<typeof jobAssignBody>

/** `PUT /jobs/:id/comeback` — links this job card to the job card it redoes.
 *
 *  A comeback is the record behind the rework and quality KPIs: the second
 *  visit says which first visit it is redoing, so the rework counts against the
 *  technician of the *original* job. `null` unlinks a link made in error. The
 *  target is checked to exist in the caller's own tenant and not to be the job
 *  itself; the chain is not otherwise restricted — a comeback on a comeback is
 *  a real and informative sequence. */
export const jobComebackBody = z.object({ redoesJobCardId: ulid.nullable() })
export type JobComebackBody = z.infer<typeof jobComebackBody>

/** `GET /jobs/:id/expected-duration` — what the assigning screen prefills with.
 *
 *  Three separate answers, never merged into one number by the server:
 *  `standardMinutes` (the canned job's standard time for this service, null
 *  when no canned job states one), `suggestedMinutes` (the median net time of
 *  this garage's completed jobs of the same service, null below
 *  `minSamples`), and `prefill`/`prefillSource` — what the screen should put in
 *  the field, which is the suggestion when the garage switched auto-fill on and
 *  the standard time otherwise. `mayAssign` mirrors the role gate so the button
 *  reads honestly; the route is still the boundary. */
export const expectedDurationAdvice = z.object({
  service: z.string(),
  standardMinutes: z.number().int().nullable(),
  suggestedMinutes: z.number().int().nullable(),
  /** How many completed jobs of this service the median was taken over. */
  sampleCount: z.number().int(),
  /** The sample size a suggestion needs; below it `suggestedMinutes` is null. */
  minSamples: z.number().int(),
  /** Whether the garage switched suggestion auto-fill on. Null = not configured. */
  autoFill: z.boolean().nullable(),
  prefill: z.number().int().nullable(),
  prefillSource: expectedSource.nullable(),
  mayAssign: z.boolean(),
  /** The roles the garage allows to assign and set a duration, or null when it
   *  has not decided — in which case `jobcards:e` alone governs, as before. */
  allowedRoles: z.array(z.string()).nullable(),
})
export type ExpectedDurationAdvice = z.infer<typeof expectedDurationAdvice>

/* ── CC-03: the technician answers an assignment (W9 · N20) ── */

/** Where one assignment offer is (`job_assignment_offers.status`).
 *
 *  Assigning a job is an offer, not a fact: the technician accepts it, rejects
 *  it, or asks the assigner for a change (a part that is missing, a skill they
 *  do not have, a date they cannot make). Rejecting and asking both need a
 *  reason — a refusal nobody can read is a refusal nobody can act on, so the
 *  reason is required by the contract, by the route and by a CHECK. */
export const jobAssignmentStatus = z.enum(['offered', 'accepted', 'rejected', 'change_requested'])
export type JobAssignmentStatus = z.infer<typeof jobAssignmentStatus>

/** The assignment lifecycle (`checkTransition('jobAssignment', …)`).
 *
 *  `accepted` and `rejected` are both final, for the same reason: the offer has
 *  been answered. A rejected job returns to the unassigned pool and a later
 *  change of plan on an accepted one is a *new* offer from the assigner, never
 *  a second answer to this one — which is what keeps "who was asked, what they
 *  said and why" readable row by row instead of being overwritten in place.
 *
 *  `change_requested → offered` is the assigner answering the change request:
 *  the ball goes back to the technician, who may then accept, reject or ask
 *  again. `change_requested → accepted` and `→ rejected` are the technician
 *  settling it without waiting for an answer. */
export const JOB_ASSIGNMENT_STATUS_TRANSITIONS: Readonly<
  Record<JobAssignmentStatus, readonly JobAssignmentStatus[]>
> = {
  offered: ['accepted', 'rejected', 'change_requested'],
  accepted: [],
  rejected: [],
  change_requested: ['offered', 'accepted', 'rejected'],
}

/** The technician's answer. `accept` carries no reason; `reject` and
 *  `request_change` require one — `checkAssignmentResponse` in
 *  `rules/workshop.ts` is the single place that decides which. */
export const jobAssignmentAction = z.enum(['accept', 'reject', 'request_change'])
export type JobAssignmentAction = z.infer<typeof jobAssignmentAction>

/** `POST /jobs/:id/assignment/respond`. The reason is optional *here* so the
 *  refusal for a missing one is the business rule's sentence ("Say why …")
 *  rather than a bare schema error, and so one shape serves all three
 *  answers; the route refuses an empty reason for the two that need it. */
export const jobAssignmentRespondBody = z
  .object({
    action: jobAssignmentAction,
    reason: z.string().trim().max(500).optional(),
  })
  .strict()
export type JobAssignmentRespondBody = z.infer<typeof jobAssignmentRespondBody>

/** `POST /jobs/:id/assignment/answer` — the assigner's reply to a change
 *  request. Answering is itself the decision to keep the technician on the
 *  job, so the text is required: an empty answer is a silent re-offer. */
export const jobAssignmentAnswerBody = z.object({ answer: nonEmpty.max(500) }).strict()
export type JobAssignmentAnswerBody = z.infer<typeof jobAssignmentAnswerBody>

/** The live assignment offer as the job screens receive it. */
export const jobAssignmentRow = appRow({
  jobCardId: ulid,
  jobCode: z.string(),
  technicianId: ulid,
  technicianName: z.string(),
  status: jobAssignmentStatus,
  /** The technician's reason; null while the offer is unanswered. */
  reason: z.string().nullable(),
  respondedAt: z.string().nullable(),
  /** The assigner's reply to a change request, and when it was written. */
  answer: z.string().nullable(),
  answeredAt: z.string().nullable(),
})
export type JobAssignmentRow = z.infer<typeof jobAssignmentRow>

/* ── end CC-03 ── */

/** The effective per-garage check-in policy (CC-09). Read from `ORG_DECISIONS`
 *  (`workshop.*`) by `GET /workshop/check-in-policy`, and enforced by the
 *  `checkin → inspection` transition. Every flag is a boolean with no default:
 *  false means the rule is off. */
export const checkInPolicy = z.object({
  requirePhoto: z.boolean(),
  conditionLog: z.boolean(),
  addOnSuggestions: z.boolean(),
  lateArrivalApproval: z.boolean(),
})
export type CheckInPolicy = z.infer<typeof checkInPolicy>

export type JobCardCreate = z.infer<typeof jobCardCreate>
export type JobCardUpdate = z.infer<typeof jobCardUpdate>

export const jobCardRow = appRow({
  /** The human code the board shows, e.g. `A3F8B2C1`. */
  id: z.string(),
  cust: z.string(),
  veh: z.string(),
  /** The linked customer and vehicle records, null on a card opened with a
   *  name and label only. */
  customerId: ulid.nullable(),
  vehicleId: ulid.nullable(),
  /** The label's parts, null on a card opened before they were recorded. */
  vehicleBrand: z.string().nullable(),
  vehicleSeries: z.string().nullable(),
  vehicleModel: z.string().nullable(),
  vehicleYear: z.number().int().nullable(),
  /** The check-in odometer reading in km, null when it was not recorded. */
  odometerKm: z.number().int().nullable(),
  svc: jobService,
  st: jobStatus,
  pr: jobPriority,
  stage: jobStage,
  assignedTechId: ulid.nullable(),
  /** The name of the technician the card is assigned to, or null when it is
   *  unassigned or the technician has been removed.
   *
   *  This is read from the job card itself rather than from the technician
   *  roster. The roster is a module of its own, and a role that may read a
   *  job card does not necessarily hold it — the accountant may read the card
   *  and bill it, and holds no roster grant at all. Resolving the name
   *  client-side left such a role looking at a card that plainly had a
   *  technician on it and being told "no technician assigned yet", which is a
   *  false statement about the workshop's own work. The card names who is on
   *  it; that is a fact about the card, and it travels with the card. */
  assignedTechName: z.string().nullable(),
  /** The linked vehicle's plate as the register holds it now, or null when the
   *  card has no linked vehicle or the caller may not read that vehicle. Read
   *  only: the plate belongs to the vehicle. The customer's phone is not here on
   *  purpose; it is contact data and stays behind the customer register. */
  plate: z.string().nullable(),
  /** The service bay the car is in, by the names the bay carries now. Null when
   *  it is in none, or the card is past the stages that hold a bay. */
  bayName: z.string().nullable(),
  bayNameAr: z.string().nullable(),
  /** The appointment this job card was opened from, or null for a car that
   *  arrived at the counter (DF-007). */
  appointmentId: ulid.nullable(),
  /* ── CC-02 ── */
  /** The duration this job was expected to take, in minutes, and where that
   *  number came from. Null on a card assigned before the garage started
   *  setting durations — which is why the efficiency KPI is withheld per
   *  technician rather than shown as 0. */
  expectedMinutes: z.number().int().nullable(),
  expectedSource: expectedSource.nullable(),
  /** Who set it. A duration is an expectation someone is accountable for, so
   *  the setter is on the row and not only in the audit log. */
  expectedSetBy: ulid.nullable(),
  /** The job card this one redoes, when it is a comeback (null otherwise). */
  redoesJobCardId: ulid.nullable(),
  /** CC-08: the live finish estimate derived from `expectedMinutes`.
   *  `etaAt` is an ISO instant, null when it cannot be stated; while
   *  `etaPaused` is true the work is paused and no estimate is given. Both are
   *  server-owned — the timer routes write them, a PATCH cannot. */
  etaAt: z.string().nullable(),
  etaPaused: z.boolean(),
})

export type JobCardRow = z.infer<typeof jobCardRow>

/* ── Workshop flow phase 4: the approved work, line by line ── */

/** One line of approved work as the technician sees it
 *  (`GET /jobs/:id/work-lines`). No prices: the technician needs the work, not
 *  the bill. `done` is a live `job_line_progress` row. */
export const jobWorkLine = z.object({
  lineId: ulid,
  estimateId: ulid,
  estimateCode: z.string(),
  description: z.string(),
  descriptionAr: z.string().nullable(),
  kind: z.enum(['part', 'labour']),
  qty: z.number(),
  done: z.boolean(),
  doneAt: z.string().nullable(),
  /** Who marked it done: the account id, and its name when the reader may see
   *  that account. */
  doneBy: z.string().nullable(),
  doneByName: z.string().nullable(),
  note: z.string().nullable(),
})
export type JobWorkLine = z.infer<typeof jobWorkLine>

/** Work the customer said no to on this card, named so nobody fits it. */
export const jobDeclinedWork = z.object({
  id: ulid,
  description: z.string(),
  descriptionAr: z.string().nullable(),
})
export type JobDeclinedWork = z.infer<typeof jobDeclinedWork>

/** `GET /jobs/:id/work-lines`. `loggedMinutes` is the net time of the timers
 *  already stopped on the card, as far as the reader may see them: a
 *  technician's own, everybody's for a manager. A live timer is not in it. */
export const jobWorkLines = z.object({
  jobCardId: ulid,
  stage: z.string(),
  rows: z.array(jobWorkLine),
  declined: z.array(jobDeclinedWork),
  loggedMinutes: z.number().int(),
})
export type JobWorkLines = z.infer<typeof jobWorkLines>

/** `POST /jobs/:id/work-lines/:lineId/done` — optional note ("pads 4mm, discs ok"). */
export const jobWorkLineDone = z.object({ note: z.string().trim().max(500).optional() }).strict()
export type JobWorkLineDone = z.infer<typeof jobWorkLineDone>

/* ── Workshop flow phase 5: quality control that is recorded ── */

/** One item a garage checks at QC. `key` is stable across label edits. */
export const qcChecklistItem = z.object({
  key: z.string().regex(/^[a-z0-9_]{1,40}$/, 'Use lower-case letters, digits and underscores.'),
  label: nonEmpty.max(120),
  labelAr: z.string().trim().max(120).optional(),
})
export type QcChecklistItem = z.infer<typeof qcChecklistItem>

/** The checklist when a garage has not set `workshop.qcChecklist` (D-220):
 *  the quality-check board's seven points. A result already recorded keeps the
 *  labels it was recorded with. */
export const DEFAULT_QC_CHECKLIST: readonly QcChecklistItem[] = [
  { key: 'repair_verified', label: 'All repair items verified', labelAr: 'التحقق من جميع بنود الإصلاح' },
  { key: 'fluids_topped', label: 'Fluids topped up', labelAr: 'مستويات السوائل مكتملة' },
  { key: 'test_drive', label: 'Road test passed', labelAr: 'تجربة القيادة ناجحة' },
  { key: 'no_warning_lights', label: 'No warning lights on dash', labelAr: 'لا توجد لمبات تحذير' },
  { key: 'service_reminder_reset', label: 'Service reminder reset', labelAr: 'إعادة ضبط تذكير الصيانة' },
  { key: 'cleaned', label: 'Vehicle cleaned inside & out', labelAr: 'تنظيف المركبة من الداخل والخارج' },
  { key: 'old_parts_bagged', label: 'Old parts bagged for customer', labelAr: 'القطع القديمة في كيس للعميل' },
]

/** How far a road test drove, in whole metres in steps of a hundred: the
 *  screen takes kilometres to one decimal place, and `6.4 km` is `6400`. */
export const roadTestMeters = z.number().int().min(100).max(999_900).multipleOf(100)

/** `POST /jobs/:id/qc-result` — one QC attempt, recorded before the card moves.
 *  A pass needs every item on the garage's checklist passed; a return to
 *  repair needs the reason, which the technician reads. */
export const qcResultBody = z
  .object({
    result: z.enum(['pass', 'return']),
    items: z
      .array(z.object({ key: z.string().max(40), passed: z.boolean(), note: z.string().trim().max(500).optional() }).strict())
      .max(30),
    notes: z.string().trim().max(2000).optional(),
    /** The road test. Both are optional; the route refuses an odometer below
     *  the card's check-in reading. */
    roadTestM: roadTestMeters.optional(),
    odometerAfterKm: odometerKm.optional(),
  })
  .strict()
  .refine((v) => v.result !== 'return' || (v.notes ?? '').length > 0, {
    message: 'Say why the car goes back to repair.',
    path: ['notes'],
  })
export type QcResultBody = z.infer<typeof qcResultBody>
