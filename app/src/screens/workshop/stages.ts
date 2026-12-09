/** The job-card stage vocabulary, as the API speaks it.
 *
 *  `packages/contract` owns the authoritative list (`jobStage`,
 *  `JOB_STAGE_TRANSITIONS`) and the server enforces it. The app does not depend
 *  on that package — `app/package.json` has no `@salis/contract` entry and
 *  adding one is agent 05's call, not this domain's — so the vocabulary is
 *  mirrored here, deliberately and in one file rather than spread across six
 *  screens the way the design bundle spread it.
 *
 *  This is a **display** mirror. Nothing here is a guarantee: the stage machine
 *  runs server-side on `POST /jobs/:id/transition`, and a client that got the
 *  order wrong would be corrected by a 422 rather than allowed through (§36
 *  applies to business rules for the same reason it applies to permissions).
 */
import { WORKSHOP_STAGES } from '@/components/ui/WorkflowStepper'
import type { RowOf } from '@/data/useCollection'

/** `packages/contract/src/entities/jobCard.ts` → `jobStage`. */
export const JOB_STAGES = [
  'checkin',
  'inspection',
  'estimate',
  'repair',
  'qc',
  'delivery',
  'invoiced',
  'closed',
] as const

export type JobStage = (typeof JOB_STAGES)[number]

export function isJobStage(value: unknown): value is JobStage {
  return typeof value === 'string' && (JOB_STAGES as readonly string[]).includes(value)
}

/** The job row as the **API** presents it.
 *
 *  `RowOf<'jobs'>` is inferred from the design fixtures, which predate the
 *  database and carry neither `stage` nor `assignedTechId` nor the entity
 *  metadata. Both shapes reach a screen — fixtures with `VITE_API_URL` unset,
 *  API rows with it set — so the extra columns are optional here rather than
 *  required. A screen must degrade honestly when they are absent instead of
 *  rendering `undefined`.
 */
export type JobRow = RowOf<'jobs'> & {
  stage?: string
  assignedTechId?: string | null
  /** The linked customer and vehicle records — null on a card opened with a
   *  name and label only, absent on a fixture row. */
  customerId?: string | null
  vehicleId?: string | null
  /** The vehicle label's parts and the check-in odometer — null on a card
   *  opened with a label only, absent on a fixture row. */
  vehicleBrand?: string | null
  vehicleSeries?: string | null
  vehicleModel?: string | null
  vehicleYear?: number | null
  odometerKm?: number | null
  /** CC-08: the expected working time and the live finish estimate the
   *  job-timer routes keep. `etaAt` is an ISO instant or null; while
   *  `etaPaused` is true the work is paused and no estimate is given. */
  expectedMinutes?: number | null
  etaAt?: string | null
  etaPaused?: boolean
  /** What the car came in for, in words (the booked service and the
   *  customer's booking note, or what the counter typed) — null when nothing
   *  was written, absent on a fixture row. */
  complaint?: string | null
  _id?: string
  _version?: number
  _createdAt?: string
  _updatedAt?: string
}

/** Where each stage sits on the six-step rail the design draws.
 *
 *  Eight stages, six steps: `invoiced` and `closed` are both past delivery, and
 *  the rail has nowhere further to go — it stays full rather than inventing a
 *  seventh dot the design does not have. */
const RAIL_POSITION: Readonly<Record<JobStage, number>> = {
  checkin: 0,
  inspection: 1,
  estimate: 2,
  repair: 3,
  qc: 4,
  delivery: 5,
  invoiced: 5,
  closed: 5,
}

/** The stepper label for a stage, or Check-In for a row that carries no stage
 *  at all — which is every fixture row, and is the honest reading: a job card
 *  that has not recorded a stage has not moved past the one it opens in. */
export function railLabelFor(stage: string | undefined): string {
  const index = isJobStage(stage) ? RAIL_POSITION[stage] : 0
  return WORKSHOP_STAGES[index] ?? WORKSHOP_STAGES[0]
}

export function railIndexFor(stage: string | undefined): number {
  return isJobStage(stage) ? RAIL_POSITION[stage] : 0
}

const RAIL_IDS = ['checkin', 'inspection', 'estimate', 'repair', 'qc', 'delivery'] as const

export const RAIL_STAGES = RAIL_IDS.map((id, index) => ({
  id,
  label: WORKSHOP_STAGES[index] ?? id,
}))

export const STAGE_ROUTES: Readonly<Record<(typeof RAIL_STAGES)[number]['id'], string>> = {
  checkin: '/workshop-check-in',
  inspection: '/workshop-inspection',
  estimate: '/workshop-estimate',
  repair: '/job-detail',
  qc: '/workshop-qc',
  delivery: '/workshop-delivery',
}

export function railIndexForJob(job: { st?: string; stage?: string }): number {
  /* A recorded stage is authoritative. Fixture and older rows carry only the
   * board projection, so use its canonical stage rather than counting every
   * such card at check-in. */
  return isJobStage(job.stage)
    ? railIndexFor(job.stage)
    : railIndexFor(STAGE_FOR_STATUS[jobStatusFor(job).key])
}

/** The stage the card still has to reach before `actsAt`'s action is real, or
 *  null when the card is at (or past) it.
 *
 *  Audit H9: the delivery screen's «Complete Delivery» and the gate-pass
 *  buttons were live while the card stood at estimate. The server refuses the
 *  skipped gates anyway (`POST /jobs/:id/transition`, the gate-pass payment
 *  rule), so this decides nothing — it only keeps the screen honest, the same
 *  way `WorkshopQC` already withholds its verdict off `job.stage`. A row with
 *  no recorded stage reads as check-in, as it does on the rail. Undefined job
 *  returns null: the no-card case has its own notice and its own disabling. */
export function stageNotReached(
  job: { stage?: string } | undefined,
  actsAt: JobStage,
): JobStage | null {
  if (!job) return null
  const current: JobStage = isJobStage(job.stage) ? job.stage : 'checkin'
  return JOB_STAGES.indexOf(current) < JOB_STAGES.indexOf(actsAt) ? current : null
}

export function nextStageOf(stage: string | undefined): JobStage | undefined {
  const current = isJobStage(stage) ? stage : 'checkin'
  return JOB_STAGES[JOB_STAGES.indexOf(current) + 1]
}

/* ── the board status, and the one rule that keeps it and the stage in step ── */

/** The board status — the coarse operational status the job board shows.
 *
 *  The contract models **two** facts about a job card and the app must not
 *  confuse them: the *stage*, the gate machine the work walks through
 *  (`checkin → … → closed`), and the *status*, the board's projection of it
 *  (`packages/contract/src/entities/jobCard.ts`: "a gate cannot be skipped
 *  and the board must still say `in_progress`"). The server owns the
 *  projection; the screens show both, and must never invent a third. */
export type BoardStatus = 'pending' | 'in_progress' | 'completed' | 'delivered' | 'cancelled'

/** The board statuses, in the order the board shows them. */
export const BOARD_STATUSES: readonly { id: BoardStatus; label: string }[] = [
  { id: 'pending', label: 'Pending' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'completed', label: 'Completed' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'cancelled', label: 'Cancelled' },
]

export function isBoardStatus(value: unknown): value is BoardStatus {
  return typeof value === 'string' && (BOARD_STATUSES as readonly { id: string }[]).some((s) => s.id === value)
}

/** The stage each board status projects to — the server's own projection
 *  (`STATUS_FOR_STAGE` in `server/src/routes/workshop.ts`), mirrored.
 *
 *  Transcribed rather than imported, because the app deliberately does not
 *  depend on `@salis/contract`. `tests/unit/job-status.test.ts` asserts the
 *  round trip — `STATUS_FOR_STAGE[STAGE_FOR_STATUS[status]] === status` — so
 *  the copy cannot drift from the rule the server enforces. */
export const STATUS_FOR_STAGE: Readonly<Record<JobStage, BoardStatus>> = {
  checkin: 'pending',
  inspection: 'in_progress',
  estimate: 'in_progress',
  repair: 'in_progress',
  qc: 'in_progress',
  delivery: 'completed',
  invoiced: 'completed',
  closed: 'delivered',
}

/** The stage each board status implies, where the projection is one-to-one.
 *
 *  Three of the five name theirs exactly. `in_progress` spans four stages —
 *  inspection, estimate, repair and quality check — so it names the one in
 *  the middle of the work, `repair`, and every status that projects onto
 *  `in_progress` agrees with it. A card at `qc` reads `in_progress` on the
 *  board and `Quality Check` on the rail: two facts about one card, and
 *  never a third.
 *
 *  This is a **reading aid**, not a position: a row that records no stage has
 *  not recorded one, and the rail says so rather than inventing a gate the
 *  record does not name. `stageForJob` is therefore deliberately not part of
 *  this file — the rail keeps the stage the row carries. */
export const STAGE_FOR_STATUS: Readonly<Record<BoardStatus, JobStage>> = {
  pending: 'checkin',
  in_progress: 'repair',
  completed: 'delivery',
  delivered: 'closed',
  /* A cancelled card has left the pipeline — it has no stage of its own. The
   * rail's last step is where a finished card sits, and nothing writes
   * `cancelled` today; the board status is read from the row, not from here,
   * so this never overrides it. */
  cancelled: 'closed',
}

/** The canonical status of a job card (SAL-08).
 *
 *  One rule, so the dashboard, the job queue and the job card itself cannot
 *  disagree about the same card. It used to: the dashboard and the queue read
 *  the board status, the job card's rail read the stage, and the services
 *  panel on that same card derived a *third* status from the rail position —
 *  so one fixture card read "In Progress" on its pill and "Pending" two
 *  centimetres below it, while the dashboard counted it under a third word.
 *
 *  The board status wins when the row carries one — it is the server's own
 *  projection of the stage — and the stage is read through the same
 *  projection when it does not. A row that carries neither fails closed on
 *  `pending`, which is where a job card starts. */
export interface JobStatusSummary {
  /** The board status — one of the five the contract declares. */
  key: BoardStatus
  /** The label the screens print. */
  label: string
}

export function jobStatusFor(job: { st?: string; stage?: string }): JobStatusSummary {
  const key = isBoardStatus(job.st)
    ? job.st
    : isJobStage(job.stage)
      ? STATUS_FOR_STAGE[job.stage]
      : 'pending'
  return { key, label: boardStatusLabel(key) }
}

/** The label for a board status. */
export function boardStatusLabel(status: BoardStatus): string {
  return BOARD_STATUSES.find((entry) => entry.id === status)?.label ?? status
}

/** How many job cards sit in each board status.
 *
 *  One aggregation, computed from `jobStatusFor`, so the pipeline strip, the
 *  donut and the legend on the dashboard all count the same cards the same
 *  way — and the job queue's own list cannot be a different number. */
export function jobStatusCounts(
  jobs: readonly { st?: string; stage?: string }[]
): { id: BoardStatus; label: string; count: number }[] {
  const counts = new Map<BoardStatus, number>()
  for (const job of jobs) {
    const { key } = jobStatusFor(job)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return BOARD_STATUSES.map((entry) => ({
    id: entry.id,
    label: entry.label,
    count: counts.get(entry.id) ?? 0,
  }))
}

/** Where the work of each stage is done: the screen that holds that stage's
 *  form and its forward (and, where the machine allows one, backward) move.
 *
 *  The job card links here rather than moving the stage itself, so every move
 *  still goes through the stage screen's own checks and `useJobStage`. Repair
 *  has no screen of its own on the staff side: the hand-over to quality control
 *  lives on the QC screen, which is where the estimate already sends the card.
 *  Invoiced and closed have no stage screen. */
export const STAGE_SCREEN: Readonly<Record<JobStage, { route: string; action: string } | null>> = {
  checkin: { route: '/workshop-check-in', action: 'Continue check-in' },
  inspection: { route: '/workshop-inspection', action: 'Continue inspection' },
  estimate: { route: '/workshop-estimate', action: 'Open the estimate' },
  repair: { route: '/workshop-qc', action: 'Hand over to quality check' },
  qc: { route: '/workshop-qc', action: 'Open quality check' },
  delivery: { route: '/workshop-signature', action: 'Start the handover' },
  invoiced: null,
  closed: null,
}

/** The stage screen for a card, with the card's id on the link. A row with no
 *  stage reads as check-in, as it does on the rail. */
export function stageScreenFor(job: { id: string; stage?: string }): { href: string; action: string } | null {
  const stage: JobStage = isJobStage(job.stage) ? job.stage : 'checkin'
  const screen = STAGE_SCREEN[stage]
  return screen ? { href: `${screen.route}?id=${encodeURIComponent(job.id)}`, action: screen.action } : null
}

/** The audit verbs a job card's trail carries, as people say them. An action
 *  not listed shows as the server names it.
 *
 *  Here rather than in one screen because two screens render the same trail —
 *  `JobDetail`'s activity list and `JobCardDetail`'s activity timeline — and
 *  the same audit row must not read as two different events depending on which
 *  one you opened. */
export const AUDIT_ACTION: Readonly<Record<string, string>> = {
  create: 'Job card opened',
  update: 'Job card edited',
  transition: 'Stage changed',
  assign: 'Technician assigned',
}
