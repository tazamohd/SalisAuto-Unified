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
