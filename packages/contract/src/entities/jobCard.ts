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
  /** How long the work is expected to take, in minutes of working time (CC-08).
   *  The live ETA is derived from it; `null` clears it. */
  expectedMinutes: z.number().int().min(1).max(14_400).nullable().optional(),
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
  /** CC-08: the expected working time, and the live finish estimate derived
   *  from it. `etaAt` is an ISO instant, null when it cannot be stated; while
   *  `etaPaused` is true the work is paused and no estimate is given. Both are
   *  server-owned — the timer routes write them, a PATCH cannot. */
  expectedMinutes: z.number().int().nullable(),
  etaAt: z.string().nullable(),
  etaPaused: z.boolean(),
})

export type JobCardRow = z.infer<typeof jobCardRow>
