/** Job cards — the central workshop entity (`DATA_MODEL.md` §JOBS).
 *
 *  The design's `st` values are the operational statuses the board shows; the
 *  handoff's stage list is the workflow the job walks through. Both are
 *  modelled: `status` for the board, `stage` for the gate machine, because a
 *  gate cannot be skipped and the board must still say `in_progress`. */
import { z } from 'zod'
import { nonEmpty, ulid } from '../primitives'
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
 *  onto an edge here. `delivered` is final. Nothing writes `cancelled` today;
 *  it is declared final so a cancelled job is never revived. */
export const JOB_STATUS_TRANSITIONS: Readonly<Record<JobStatus, readonly JobStatus[]>> = {
  pending: ['in_progress'],
  in_progress: ['completed'],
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
  repair: ['qc'],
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
export const jobCardUpdate = jobCardCreate.partial().omit({ stage: true, status: true })

export const jobTransitionBody = z.object({
  to: jobStage,
  reason: z.string().max(500).optional(),
})

export const jobAssignBody = z.object({ techId: ulid })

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
  /** The appointment this job card was opened from, or null for a car that
   *  arrived at the counter (DF-007). */
  appointmentId: ulid.nullable(),
})

export type JobCardRow = z.infer<typeof jobCardRow>
