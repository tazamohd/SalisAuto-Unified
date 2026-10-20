/** Per-job timer with pause reasons (CC-01, checklist W12).
 *
 *  A technician runs one timer at a time on an assigned job card. The timer is
 *  the ledger behind the technician portal's big-button job-timer surface and
 *  the supervisor's pause-approval queue.
 *
 *  ─── The server clock is the only clock ──────────────────────────────────
 *
 *  `started_at`, `ended_at` and every pause timestamp are written from the
 *  database's `now()` by `server/src/routes/job-timer.ts`, never from a request
 *  body. A start body carries a `jobCardId` and nothing else; pause, resume and
 *  stop carry no time at all. This is the same discipline `timeClockPunch`
 *  already applies to the punch ledger.
 *
 *  ─── Net time = clocked minus approved pauses ───────────────────────────
 *
 *  A pause either is automatic (no approval, counts as a pause immediately),
 *  needs a supervisor approval (counts only once approved), or is rejected
 *  (counts as working time). `jobNetMinutes` in `rules/job-timer.ts` is the
 *  single formula; a rejected pause simply never enters the pause sum.
 *
 *  ─── One live timer per technician ───────────────────────────────────────
 *
 *  A partial unique index over `(org_id, technician_id)` for the live states is
 *  the rule, not a SELECT-then-INSERT: two simultaneous starts race, and only
 *  the index makes exactly one win.
 */
import { z } from 'zod'
import { isoDateTime, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'

/* ------------------------------------------------------------- enumerations */

/** Where one job timer is. `running` and `paused` are the live states (the
 *  partial unique index allows one per technician); `stopped` is final and has
 *  an `endedAt`. */
export const jobTimerStatus = z.enum(['running', 'paused', 'stopped'])
export type JobTimerStatus = z.infer<typeof jobTimerStatus>

/** The timer lifecycle. `running` ⇄ `paused`; either live state stops.
 *  `stopped` is final: a stopped timer is never reopened — the technician
 *  starts a new one on the job. */
export const JOB_TIMER_STATUS_TRANSITIONS: Readonly<
  Record<JobTimerStatus, readonly JobTimerStatus[]>
> = {
  running: ['paused', 'stopped'],
  paused: ['running', 'stopped'],
  stopped: [],
}

/** Where one pause is. `auto` and `approved` count against the timer;
 *  `pending` is awaiting a supervisor; `rejected` counts as working time. */
export const jobPauseStatus = z.enum(['auto', 'pending', 'approved', 'rejected'])
export type JobPauseStatus = z.infer<typeof jobPauseStatus>

/* ---------------------------------------------------------- reason catalog */

/** A per-garage pause reason: a code plus the two labels, and whether starting
 *  it is immediate (`needsApproval: false`) or needs a supervisor, and whether
 *  the technician must write a note. */
export const jobPauseReason = z.object({
  code: z.string().min(1).max(64),
  labelEn: z.string().min(1).max(200),
  labelAr: z.string().min(1).max(200),
  needsApproval: z.boolean(),
  requiresNote: z.boolean(),
  sort: z.number().int().min(0),
})

/** The defaults an org gets before it configures its own rows. Prayer and a
 *  short break are automatic; the waiting/other reasons require a note and a
 *  supervisor's approval. */
export const JOB_PAUSE_REASON_DEFAULTS: readonly z.infer<typeof jobPauseReason>[] = [
  { code: 'prayer', labelEn: 'Prayer', labelAr: 'صلاة', needsApproval: false, requiresNote: false, sort: 0 },
  { code: 'short_break', labelEn: 'Short break', labelAr: 'استراحة قصيرة', needsApproval: false, requiresNote: false, sort: 1 },
  { code: 'waiting_parts', labelEn: 'Waiting for parts', labelAr: 'بانتظار القطع', needsApproval: true, requiresNote: true, sort: 2 },
  { code: 'waiting_customer', labelEn: 'Waiting for customer', labelAr: 'بانتظار العميل', needsApproval: true, requiresNote: true, sort: 3 },
  { code: 'waiting_approval', labelEn: 'Waiting for approval', labelAr: 'بانتظار الاعتماد', needsApproval: true, requiresNote: true, sort: 4 },
  { code: 'other', labelEn: 'Other', labelAr: 'أخرى', needsApproval: true, requiresNote: true, sort: 5 },
] as const

/* ----------------------------------------------------------------- requests */

/** `POST /job-timer/start`. Only the job card; the server stamps `now()`. */
export const jobTimerStart = z.object({ jobCardId: ulid }).strict()
export type JobTimerStart = z.infer<typeof jobTimerStart>

/** `POST /job-timer/pause`. A reason code plus an optional note; a reason that
 *  requires a note is refused without one in the route. */
export const jobTimerPause = z
  .object({ reasonCode: z.string().min(1).max(64), note: z.string().trim().max(500).optional() })
  .strict()
export type JobTimerPause = z.infer<typeof jobTimerPause>

/** `POST /job-timer/resume`. No body: the server stamps `now()`. */
export const jobTimerResume = z.object({}).strict()

/** `POST /job-timer/stop`. An optional note; the server stamps `now()`. */
export const jobTimerStop = z.object({ note: z.string().trim().max(500).optional() }).strict()

/** `POST /job-timer/pauses/:id/approve`. A supervisor's optional note. */
export const jobPauseApprove = z.object({ note: z.string().trim().max(500).optional() }).strict()

/** `POST /job-timer/pauses/:id/reject`. Rejecting needs a note, like voiding a
 *  punch: the decision is never silent. */
export const jobPauseReject = z.object({ note: nonEmpty.max(500) }).strict()

/** `PUT /job-timer/settings`. Per-garage: whether a job timer needs an open
 *  shift punch before it may start. */
export const jobTimerSettingsUpdate = z.object({ requireOpenShift: z.boolean() }).strict()

/* --------------------------------------------------------------------- rows */

/** A job timer as the screens receive it. Minutes only; the punching user's id
 *  is not presented. */
export const jobTimerEntryRow = appRow({
  technicianId: ulid,
  technicianName: z.string(),
  jobCardId: ulid,
  jobCode: z.string(),
  startedAt: isoDateTime,
  endedAt: isoDateTime.nullable(),
  status: jobTimerStatus,
  /** Approved/automatic pause minutes accrued so far. */
  pausedMinutes: z.number().int().min(0),
  /** Net minutes = clocked − paused; null until the timer is stopped. */
  netMinutes: z.number().int().min(0).nullable(),
})
export type JobTimerEntryRow = z.infer<typeof jobTimerEntryRow>

/** A pause as the screens receive it. */
export const jobPauseRow = appRow({
  jobTimeEntryId: ulid,
  reasonCode: z.string(),
  reasonLabelEn: z.string(),
  reasonLabelAr: z.string(),
  note: z.string().nullable(),
  status: jobPauseStatus,
  startedAt: isoDateTime,
  endedAt: isoDateTime.nullable(),
  minutes: z.number().int().min(0).nullable(),
  approvedAt: isoDateTime.nullable(),
  rejectedAt: isoDateTime.nullable(),
  rejectionNote: z.string().nullable(),
})
export type JobPauseRow = z.infer<typeof jobPauseRow>

/** A pause reason as the reason picker receives it. Defaults have no `_id`; a
 *  per-garage override row has one. */
export const jobPauseReasonRow = z.object({
  _id: ulid.nullable(),
  code: z.string(),
  labelEn: z.string(),
  labelAr: z.string(),
  needsApproval: z.boolean(),
  requiresNote: z.boolean(),
  sort: z.number().int().min(0),
})
export type JobPauseReasonRow = z.infer<typeof jobPauseReasonRow>
