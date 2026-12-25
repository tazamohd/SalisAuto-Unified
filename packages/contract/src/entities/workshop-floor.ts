/** Workshop floor (CC-10) — the blocked-work list, the reception queue and the
 *  waiting-room display.
 *
 *  Recorded vs derived, decided once here so neither side re-decides it:
 *
 *   - **A hold is recorded.** Nothing in the schema ties a job card to the
 *     parts it is waiting for — a purchase order names a supplier, not a job —
 *     so "waiting on parts" cannot be derived without inventing a link. The
 *     supervisor records it, with an owner who is chasing it, and the age is
 *     counted from that moment.
 *   - **Waiting on the customer's approval is derived.** A live job whose
 *     estimate is `sent` is waiting for the customer's answer; the estimate
 *     already says so, and a second recorded flag would drift from it. The
 *     blocked-work read folds those rows in beside the recorded holds.
 *   - **The reception queue is recorded.** A walk-in has no other row until a
 *     job card is opened, and the waiting order is the order people arrived.
 *     An arrival for a booking points at its appointment rather than copying a
 *     guess of it.
 *   - **The waiting-room board is derived** from live job stages and the
 *     queue's ticket numbers, and carries nothing else. `waitingRoomBoard` is
 *     `.strict()` all the way down: the server parses its own response through
 *     it, so a customer name, a plate or a vehicle label added to the board by
 *     mistake fails the request instead of reaching a screen in a public room
 *     (PDPL).
 */
import { z } from 'zod'
import { nonEmpty, ulid } from '../primitives'
import { jobStage } from './jobCard'

/* ─────────────────────────────────────────────────────────── blocked work */

/** Why a job is not moving. `parts` — waiting for a part to arrive. `approval`
 *  — waiting for an approval that is not the estimate's own (an insurer, a
 *  fleet manager), recorded by hand because no row in this system holds it. */
export const jobHoldReason = z.enum(['parts', 'approval'])
export type JobHoldReason = z.infer<typeof jobHoldReason>

/** `POST /jobs/:id/holds` — record that a job is blocked. */
export const jobHoldCreate = z.object({
  reason: jobHoldReason,
  /** What it is waiting for, in the supervisor's words ("brake pads, PO-0042"). */
  note: z.string().trim().max(500).optional(),
  /** The staff user chasing it. Defaults to the caller. */
  ownerUserId: ulid.optional(),
})
export type JobHoldCreate = z.infer<typeof jobHoldCreate>

/** `POST /job-holds/:id/release` — the part arrived, or the approval came. */
export const jobHoldRelease = z.object({
  note: z.string().trim().max(500).optional(),
})
export type JobHoldRelease = z.infer<typeof jobHoldRelease>

/** Where a blocked-work row came from: a recorded hold, or a `sent` estimate. */
export const blockedWorkSource = z.enum(['hold', 'estimate'])
export type BlockedWorkSource = z.infer<typeof blockedWorkSource>

/** One row of `GET /workshop/blocked-work`. Staff-only, so it names the
 *  customer and the vehicle — the supervisor has to know whose car it is. */
export const blockedWorkItem = z.object({
  source: blockedWorkSource,
  /** The hold's id for a recorded hold; null for a derived estimate row. */
  holdId: ulid.nullable(),
  jobCardId: ulid,
  jobCode: z.string(),
  stage: jobStage,
  reason: jobHoldReason,
  note: z.string().nullable(),
  /** When the block started: the hold's `raised_at`, or the estimate's last
   *  change — the closest recorded moment to when it went to the customer. */
  since: z.string(),
  /** Whole minutes from `since` to the server's clock at read time. */
  ageMinutes: z.number().int().nonnegative(),
  ownerUserId: z.string().nullable(),
  ownerName: z.string().nullable(),
  estimateId: z.string().nullable(),
  estimateCode: z.string().nullable(),
  customerName: z.string(),
  vehicleLabel: z.string(),
})
export type BlockedWorkItem = z.infer<typeof blockedWorkItem>

/* ─────────────────────────────────────────────────────────── stuck jobs */

/** The stages a job can be stuck at. `closed` is the end, so nothing waits
 *  there. `delivery` and `invoiced` are in: a car QC has passed that nobody
 *  collects or bills, and a bill nobody settles, are both work that stopped. */
export const STUCK_JOB_STAGES = ['checkin', 'inspection', 'estimate', 'repair', 'qc', 'delivery', 'invoiced'] as const
export type StuckJobStage = (typeof STUCK_JOB_STAGES)[number]

/** How long a job may sit at each stage before it is escalated, in minutes,
 *  when the garage has not set its own figure (`workshop.stuck*Minutes`).
 *  Clock minutes, not working minutes: a car that came in on Wednesday night
 *  and is still at check-in on Thursday morning is escalated, and the
 *  supervisor decides whether that is a problem.
 *
 *   - check-in 60: the counter should finish the walkaround within the hour.
 *   - inspection 240: half a working day to diagnose.
 *   - estimate 480: a working day for the customer to answer.
 *   - repair 1440: a day of work. A job waiting on parts is on hold, and
 *     still counts here, because a hold that runs a day is worth a look.
 *   - qc 240: half a working day for the inspector to get to it.
 *   - delivery 1440: a day for the customer to collect a finished car.
 *   - invoiced 2880: two days for a bill to be settled before it is chased. */
export const STUCK_JOB_DEFAULT_MINUTES: Readonly<Record<StuckJobStage, number>> = {
  checkin: 60,
  inspection: 240,
  estimate: 480,
  repair: 1440,
  qc: 240,
  delivery: 1440,
  invoiced: 2880,
}

/** The organization-decision key that overrides each stage's default. A
 *  stored `0` switches escalation off for that stage. */
export const STUCK_JOB_DECISIONS = {
  checkin: 'workshop.stuckCheckinMinutes',
  inspection: 'workshop.stuckInspectionMinutes',
  estimate: 'workshop.stuckEstimateMinutes',
  repair: 'workshop.stuckRepairMinutes',
  qc: 'workshop.stuckQcMinutes',
  delivery: 'workshop.stuckDeliveryMinutes',
  invoiced: 'workshop.stuckInvoicedMinutes',
} as const satisfies Record<StuckJobStage, string>

export function isStuckJobStage(stage: string): stage is StuckJobStage {
  return (STUCK_JOB_STAGES as readonly string[]).includes(stage)
}

/** The threshold that applies to a stage: the garage's figure when it set
 *  one, the default otherwise. `null` means escalation is off for the stage
 *  (a stored `0`, or a stage nothing waits at). */
export function stuckThresholdMinutes(stage: string, configured: number | null | undefined): number | null {
  if (!isStuckJobStage(stage)) return null
  const minutes = configured ?? STUCK_JOB_DEFAULT_MINUTES[stage]
  return minutes > 0 ? minutes : null
}

/** Whether a job that entered its stage at `enteredAt` is stuck at `now`, and
 *  by how much. Pure, so the list, the worker and the tests agree. */
export function judgeStuck(args: {
  stage: string
  enteredAt: Date | string
  now: Date
  thresholdMinutes: number | null
}): { ageMinutes: number; overdueMinutes: number; stuck: boolean } {
  const ageMinutes = Math.max(0, Math.floor((args.now.getTime() - new Date(args.enteredAt).getTime()) / 60_000))
  if (args.thresholdMinutes === null) return { ageMinutes, overdueMinutes: 0, stuck: false }
  const overdueMinutes = Math.max(0, ageMinutes - args.thresholdMinutes)
  return { ageMinutes, overdueMinutes, stuck: ageMinutes >= args.thresholdMinutes }
}

/** One row of `GET /workshop/stuck-jobs`. Staff-only, like blocked work. */
export const stuckJobItem = z.object({
  jobCardId: ulid,
  jobCode: z.string(),
  stage: jobStage,
  /** When the job entered the stage it is at. */
  stageEnteredAt: z.string(),
  ageMinutes: z.number().int().nonnegative(),
  thresholdMinutes: z.number().int().positive(),
  overdueMinutes: z.number().int().nonnegative(),
  /** When the escalation for this stay at this stage was raised, or null if
   *  the worker has not reached it yet. */
  escalatedAt: z.string().nullable(),
  assignedTechId: z.string().nullable(),
  customerName: z.string(),
  vehicleLabel: z.string(),
})
export type StuckJobItem = z.infer<typeof stuckJobItem>

/* ────────────────────────────────────────────────────────── reception queue */

/** `waiting` — in the lobby. `called` — asked to the counter. `served` — an
 *  advisor has them. `left` — gone without being served. */
export const receptionQueueStatus = z.enum(['waiting', 'called', 'served', 'left'])
export type ReceptionQueueStatus = z.infer<typeof receptionQueueStatus>

/** The legal moves. `called → waiting` is the person who did not come up when
 *  called and keeps their place; `served` and `left` are final. */
export const RECEPTION_QUEUE_TRANSITIONS: Readonly<Record<ReceptionQueueStatus, readonly ReceptionQueueStatus[]>> = {
  waiting: ['called', 'left'],
  called: ['served', 'waiting', 'left'],
  served: [],
  left: [],
}

export function canMoveQueueEntry(from: ReceptionQueueStatus, to: ReceptionQueueStatus): boolean {
  return RECEPTION_QUEUE_TRANSITIONS[from].includes(to)
}

/** `walk_in` — no booking. `appointment` — an arrival for a booking. */
export const receptionQueueSource = z.enum(['walk_in', 'appointment'])
export type ReceptionQueueSource = z.infer<typeof receptionQueueSource>

/** `POST /reception/queue` — a walk-in at the counter. */
export const receptionWalkInCreate = z.object({
  customerName: nonEmpty.max(160),
  phone: z.string().trim().max(32).optional(),
  customerId: ulid.optional(),
  vehicleId: ulid.optional(),
  vehicleLabel: z.string().trim().max(160).optional(),
  plate: z.string().trim().max(16).optional(),
  reason: z.string().trim().max(500).optional(),
  /** Required when the caller is not confined to a branch: a queue is one
   *  counter's, and ticket numbers count per branch per day. */
  branchId: ulid.optional(),
})
export type ReceptionWalkInCreate = z.infer<typeof receptionWalkInCreate>

/** `POST /appointments/:id/arrive` takes no body: the customer, the vehicle
 *  and the plate are the appointment's own. */

/** `POST /reception/queue/:id/transition`. `jobCardId` may accompany `served`
 *  when the advisor opened (or found) the job card for this visit. */
export const receptionQueueTransition = z.object({
  to: receptionQueueStatus,
  jobCardId: ulid.optional(),
})
export type ReceptionQueueTransition = z.infer<typeof receptionQueueTransition>

export const receptionQueueEntry = z.object({
  id: ulid,
  ticketNumber: z.number().int().positive(),
  serviceDate: z.string(),
  source: receptionQueueSource,
  appointmentId: z.string().nullable(),
  appointmentTime: z.string().nullable(),
  customerId: z.string().nullable(),
  customerName: z.string(),
  phone: z.string().nullable(),
  vehicleId: z.string().nullable(),
  vehicleLabel: z.string().nullable(),
  plate: z.string().nullable(),
  reason: z.string().nullable(),
  status: receptionQueueStatus,
  arrivedAt: z.string(),
  calledAt: z.string().nullable(),
  servedAt: z.string().nullable(),
  leftAt: z.string().nullable(),
  jobCardId: z.string().nullable(),
  /** 1-based place among the people still waiting; null once called. */
  position: z.number().int().positive().nullable(),
  waitedMinutes: z.number().int().nonnegative(),
})
export type ReceptionQueueEntry = z.infer<typeof receptionQueueEntry>

/** Where a booking of the day stands at the counter:
 *
 *   - `arrived` — it has a ticket, or it already opened its job card;
 *   - `expected` — still open and its time has not come;
 *   - `late` — still open and its time has passed. There is no grace period:
 *     the minutes late are shown, and the counter judges them;
 *   - `no_show` — somebody marked it so on the booking. Time alone never does.
 *
 *  A cancelled booking is none of these and is counted nowhere. */
export const arrivalState = z.enum(['arrived', 'expected', 'late', 'no_show'])
export type ArrivalState = z.infer<typeof arrivalState>

/** The state of one booking. `startsAt` is its start as an instant. */
export function arrivalStateOf(
  booking: { status: string; ticketed: boolean; startsAt: Date },
  now: Date,
): ArrivalState | null {
  if (booking.ticketed || booking.status === 'completed') return 'arrived'
  if (booking.status === 'cancelled') return null
  if (booking.status === 'no-show') return 'no_show'
  return booking.startsAt.getTime() <= now.getTime() ? 'late' : 'expected'
}

/** A booking of the day, as the counter reads it. */
export const expectedArrival = z.object({
  appointmentId: ulid,
  timeLabel: z.string(),
  customerId: z.string().nullable(),
  customerName: z.string(),
  /** The customer record's phone; null when the booking has no customer, or
   *  for a role customer contact details are hidden from. */
  phone: z.string().nullable(),
  vehicleLabel: z.string(),
  plate: z.string(),
  serviceLabel: z.string(),
  status: z.string(),
  state: arrivalState,
  /** Whole minutes past its time; null unless `late`. */
  lateMinutes: z.number().int().nonnegative().nullable(),
  /** The job card opened from it, when it has one. */
  jobCardId: z.string().nullable(),
})
export type ExpectedArrival = z.infer<typeof expectedArrival>

/** A booking the customer made in their own account that the workshop has not
 *  confirmed yet, for today or later. */
export const bookingRequest = z.object({
  appointmentId: ulid,
  number: z.string().nullable(),
  customerName: z.string(),
  phone: z.string().nullable(),
  vehicleLabel: z.string(),
  plate: z.string(),
  serviceLabel: z.string(),
  scheduledDate: z.string(),
  timeLabel: z.string(),
  /** What the customer wrote; null when nothing, or for a role booking notes
   *  are hidden from. */
  note: z.string().nullable(),
  requestedAt: z.string(),
})
export type BookingRequest = z.infer<typeof bookingRequest>

/** The day in figures. `booked` is the sum of the four after it. */
export const arrivalFigures = z.object({
  booked: z.number().int().nonnegative(),
  arrived: z.number().int().nonnegative(),
  expected: z.number().int().nonnegative(),
  late: z.number().int().nonnegative(),
  noShow: z.number().int().nonnegative(),
  requests: z.number().int().nonnegative(),
})
export type ArrivalFigures = z.infer<typeof arrivalFigures>

/** `GET /reception/queue`. */
export const receptionQueueRead = z.object({
  serviceDate: z.string(),
  generatedAt: z.string(),
  entries: z.array(receptionQueueEntry),
  /** Bookings still open: `expected` or `late`. */
  expected: z.array(expectedArrival),
  /** Bookings no longer waited for that have no ticket in `entries`: a
   *  no-show, or one whose job card was opened without a ticket. */
  settled: z.array(expectedArrival),
  figures: arrivalFigures,
  /** The soonest `BOOKING_REQUEST_LIMIT`; `figures.requests` counts them all. */
  requests: z.array(bookingRequest),
})
export type ReceptionQueueRead = z.infer<typeof receptionQueueRead>
export const BOOKING_REQUEST_LIMIT = 100

/* ─────────────────────────────────────────────────────── waiting-room board */

/** `POST /waiting-room/displays` — mint a display link for one branch. */
export const waitingRoomDisplayCreate = z.object({
  label: nonEmpty.max(80),
  /** Required when the caller is not confined to a branch: a board shows one
   *  branch's floor, never the whole company's. */
  branchId: ulid.optional(),
})
export type WaitingRoomDisplayCreate = z.infer<typeof waitingRoomDisplayCreate>

export const waitingRoomDisplayRevoke = z.object({
  reason: z.string().trim().min(1).max(500),
})
export type WaitingRoomDisplayRevoke = z.infer<typeof waitingRoomDisplayRevoke>

export const waitingRoomDisplay = z.object({
  id: ulid,
  label: z.string(),
  branchId: z.string(),
  createdAt: z.string(),
  revokedAt: z.string().nullable(),
  revokeReason: z.string().nullable(),
})
export type WaitingRoomDisplay = z.infer<typeof waitingRoomDisplay>

/** A job on the board: its code and where it is. Nothing that names a person
 *  or a vehicle. */
export const waitingRoomJob = z
  .object({
    code: z.string(),
    stage: jobStage,
  })
  .strict()

/** A ticket on the board. The number is what the counter calls out. */
export const waitingRoomTicket = z
  .object({
    ticketNumber: z.number().int().positive(),
    status: z.enum(['waiting', 'called']),
  })
  .strict()

/** `GET /public/waiting-room/:token`. Strict at every level — see the module
 *  comment. */
export const waitingRoomBoard = z
  .object({
    label: z.string(),
    generatedAt: z.string(),
    jobs: z.array(waitingRoomJob),
    tickets: z.array(waitingRoomTicket),
  })
  .strict()
export type WaitingRoomBoard = z.infer<typeof waitingRoomBoard>

/** The stages a waiting room sees. A job already invoiced or closed has left
 *  the floor; its customer is not waiting for it. */
export const WAITING_ROOM_STAGES = ['checkin', 'inspection', 'estimate', 'repair', 'qc', 'delivery'] as const
