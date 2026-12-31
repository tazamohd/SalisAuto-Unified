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
  /** The technician's name, carried on the card by the API so a role that may
   *  read the card but not the technician roster still sees who is on it.
   *  Absent on a fixture row, which is why the roster read remains a fallback. */
  assignedTechName?: string | null
  /** The linked vehicle's plate. Null with no linked vehicle, absent on a
   *  fixture row. */
  plate?: string | null
  /** The service bay the car is in now. Null in none, absent on a fixture row. */
  bayName?: string | null
  bayNameAr?: string | null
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
  /** The check-in intake as the server returns it (0173). `fuelEighths` is in
   *  eighths of a tank, `belongings` by the contract's stable keys, and a
   *  null or an empty list means nothing was recorded — never a zero or an
   *  empty reading standing in for "not read". Absent on a fixture row. */
  complaint?: string | null
  fuelEighths?: number | null
  belongings?: string[]
  addOnsAccepted?: string[]
  reportedIssues?: string | null
  /** When the customer was told the car will be ready, or null. A person's
   *  promise, not the computed `etaAt` below. */
  promisedAt?: string | null
  /** CC-08: the expected working time and the live finish estimate the
   *  job-timer routes keep. `etaAt` is an ISO instant or null; while
   *  `etaPaused` is true the work is paused and no estimate is given. */
  expectedMinutes?: number | null
  etaAt?: string | null
  etaPaused?: boolean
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
  repair: '/job-card-detail',
  qc: '/workshop-qc',
  delivery: '/workshop-delivery',
}

/** The registry screen each rail route opens: the name `canScreen` asks about. */
export const STAGE_ROUTE_SCREENS: typeof STAGE_ROUTES = {
  checkin: 'WorkshopCheckIn',
  inspection: 'WorkshopInspection',
  estimate: 'WorkshopEstimate',
  repair: 'JobCardDetail',
  qc: 'WorkshopQC',
  delivery: 'WorkshopDelivery',
}

/* ── counting job cards: one rule for the dashboards, the role figures and
 *    the job cards list (D2) ── */

/** The stage a job card is counted at, or null for a cancelled one, which is
 *  counted at none.
 *
 *  `GET /reports/workshop` `jobs.byStage` groups the live, uncancelled cards by
 *  their recorded stage; this is the same rule on a row, so a count made here
 *  and a count made there agree. Fixture and older rows carry no stage, so the
 *  board status names one instead. */
export function countedStageOf(job: { st?: string; stage?: string }): JobStage | null {
  const status = jobStatusFor(job).key
  if (status === 'cancelled') return null
  return isJobStage(job.stage) ? job.stage : STAGE_FOR_STATUS[status]
}

/** A card is open until it is closed or cancelled. An invoiced card is still
 *  open: it waits to be paid and handed over. */
export function isOpenJob(job: { st?: string; stage?: string }): boolean {
  const stage = countedStageOf(job)
  return stage !== null && stage !== 'closed'
}

/** `isOpenJob` over the server's per-stage counts. */
export function openJobTotal(byStage: readonly { stage: string; count: number }[]): number {
  return byStage.reduce((sum, row) => (row.stage === 'closed' ? sum : sum + row.count), 0)
}

/** The stages that have a figure: the six on the rail, and beside them the
 *  cards that are invoiced and wait to be closed. Each counts its own stage
 *  only, so together they are every open card. Closed cards have none; the
 *  Delivered status filter lists them. */
export const COUNTED_STAGES = [...RAIL_STAGES, { id: 'invoiced', label: 'Invoiced, waiting to close' }] as const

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

/** What a job card's main badge says (W4): the stage the card is at.
 *
 *  "In Progress" covers four stages, so a card that had waited weeks at the
 *  estimate read the same as one being repaired. The list, the job card, the
 *  dashboards and the technician's list all name the stage through this one
 *  function. The board status stays what is stored and what `?status=`
 *  filters on, because the reports use it.
 *
 *  A cancelled card stays Cancelled, whatever stage it was left at. A row that
 *  records no stage (every fixture row) says its board status: naming a stage
 *  the record does not hold would be a claim it does not make. The words are
 *  the rail's own, so a badge and the tile that counts its card agree. */
export function jobBadgeFor(job: { st?: string; stage?: string }): { key: JobStage | BoardStatus; label: string } {
  if (job.st === 'cancelled' || !isJobStage(job.stage)) return jobStatusFor(job)
  return { key: job.stage, label: STAGE_BADGE[job.stage] }
}

export const STAGE_BADGE: Readonly<Record<JobStage, string>> = {
  checkin: WORKSHOP_STAGES[0],
  inspection: WORKSHOP_STAGES[1],
  estimate: WORKSHOP_STAGES[2],
  repair: WORKSHOP_STAGES[3],
  qc: WORKSHOP_STAGES[4],
  delivery: 'Ready for delivery',
  invoiced: 'Invoiced',
  closed: 'Closed',
}

/** Where a card sorts by its badge: the order the work moves in, with
 *  cancelled cards last. */
export function jobBadgeOrder(job: { st?: string; stage?: string }): number {
  const stage = countedStageOf(job)
  return stage === null ? JOB_STAGES.length : JOB_STAGES.indexOf(stage)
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
export const STAGE_SCREEN: Readonly<Record<JobStage, { route: string; screen: string; action: string } | null>> = {
  checkin: { route: '/workshop-check-in', screen: 'WorkshopCheckIn', action: 'Continue check-in' },
  inspection: { route: '/workshop-inspection', screen: 'WorkshopInspection', action: 'Continue inspection' },
  estimate: { route: '/workshop-estimate', screen: 'WorkshopEstimate', action: 'Open the estimate' },
  repair: { route: '/workshop-qc', screen: 'WorkshopQC', action: 'Hand over to quality check' },
  qc: { route: '/workshop-qc', screen: 'WorkshopQC', action: 'Open quality check' },
  delivery: { route: '/workshop-delivery', screen: 'WorkshopDelivery', action: 'Start the handover' },
  invoiced: null,
  closed: null,
}

/** The stage screen for a card, with the card's id on the link. A row with no
 *  stage reads as check-in, as it does on the rail. Pass the session's
 *  `canScreen` and a screen the role may not open answers null too, so no
 *  button leads to a refusal. */
export function stageScreenFor(
  job: { id: string; stage?: string },
  canScreen: (screen: string) => boolean = () => true
): { href: string; action: string } | null {
  const stage: JobStage = isJobStage(job.stage) ? job.stage : 'checkin'
  const screen = STAGE_SCREEN[stage]
  return screen && canScreen(screen.screen) ? { href: `${screen.route}?id=${encodeURIComponent(job.id)}`, action: screen.action } : null
}

/** The audit verbs a job card's trail carries, as people say them. An action
 *  not listed shows as the server names it.
 *
 *  Here rather than in one screen because two screens render the same trail —
 *  `JobCardDetail`'s activity timeline — and
 *  the same audit row must not read as two different events depending on which
 *  one you opened. */
export const AUDIT_ACTION: Readonly<Record<string, string>> = {
  create: 'Job card opened',
  update: 'Job card edited',
  transition: 'Stage changed',
  assign: 'Technician assigned',
  escalate: 'Flagged as stuck',
  cancel: 'Job card cancelled',
  override: 'Stage gate overridden',
  approve: 'Approved',
  reject: 'Rejected',
}
