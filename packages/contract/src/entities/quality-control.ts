/** Quality Control (F-045, MVP-12) — the read model behind the QC outcomes
 *  screen: checks in a month, right-first-time, returns to repair, turnaround
 *  and the recent decisions, served by `GET /workshop/qc/summary`.
 *
 *  There is no `qc_checks` table, and that is a decision rather than an
 *  omission. A QC outcome already has one record: the move out of the `qc`
 *  stage in the append-only audit trail (`qc → delivery` is a pass, `qc →
 *  repair` a return), written by `POST /jobs/:id/transition` in the same
 *  transaction that moves the job. 0042, `./workshop-ops.ts`,
 *  `/reports/workshop` and `/workshop/qc/results` all read QC that way. A
 *  second table would be a second answer to the same question, and the two
 *  could only be kept equal by a dual write and a backfill. Everything this
 *  screen shows can be read from that trail:
 *
 *   - **inspector**: the actor of the decision row;
 *   - **handed over**: the latest `→ qc` transition on the job before the
 *     decision, which is also the "Perform repair" evidence the
 *     segregation-of-duties check reads (`server/src/security/sod.ts`);
 *   - **turnaround**: decision time minus hand-over time;
 *   - **first time**: whether the decision is the job's first QC decision.
 *
 *  The window is one calendar month in the organization's own time zone
 *  (`org_settings.timezone`, Asia/Riyadh when unset). */
import { z } from 'zod'

/** `2026-10`. Months 01–12 only, so `2026-13` is a 400 rather than a quiet
 *  roll-over into the next year. */
export const qcMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'expected YYYY-MM')

/** `GET /workshop/qc/summary`. `month` defaults to the current month in the
 *  org's time zone; `limit` caps `recent` (default 20). */
export const qcSummaryQuery = z.object({
  month: qcMonth.optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
})
export type QcSummaryQuery = z.infer<typeof qcSummaryQuery>

/** A move out of `qc` into `delivery` passed; any other move out of `qc`
 *  returned the job for rework. */
export const qcCheckResult = z.enum(['passed', 'returned'])
export type QcCheckResult = z.infer<typeof qcCheckResult>

export const QC_SUMMARY_DEFAULT_LIMIT = 20

export interface QcPerson {
  id: string
  /** Null when the id names no row the caller can read. */
  name: string | null
}

/** One QC decision. `id` is the audit row that records it. */
export interface QcCheck {
  id: string
  jobId: string
  jobCode: string
  vehicle: string
  result: QcCheckResult
  /** The job's first QC decision. A `passed` row with this true is right
   *  first time. */
  firstDecision: boolean
  /** The reason given with the transition, e.g. `qc 6/6 passed`. */
  reason: string | null
  /** Whoever made the decision. */
  inspector: (QcPerson & { role: string | null }) | null
  /** The technician the job card is assigned to now. Null when unassigned. */
  technician: QcPerson | null
  /** Whoever moved the job into `qc` before this decision. Null, together
   *  with `handedOverAt`, when no hand-over is recorded (a card created at
   *  `qc` by an import or a fixture). */
  handedOverBy: QcPerson | null
  handedOverAt: string | null
  decidedAt: string
  /** Whole minutes from the hand-over to the decision. Null with no hand-over. */
  turnaroundMinutes: number | null
}

export interface QcSummary {
  period: {
    /** `YYYY-MM`. */
    month: string
    /** The window, `[from, to)`, as instants. */
    from: string
    to: string
    timeZone: string
  }
  /** QC decisions in the window, passes and returns together. */
  checks: number
  passed: number
  returned: number
  /** Jobs whose first QC decision falls in the window, and how many of those
   *  first decisions were passes. */
  firstDecisions: number
  passedFirstTime: number
  /** `passedFirstTime / firstDecisions` as a whole percent; null when nothing
   *  was decided, rather than a 0% that would read as every job failing. */
  firstTimePassPercent: number | null
  /** Mean minutes from hand-over to decision over the window's decisions that
   *  have a recorded hand-over; null when none does. */
  avgTurnaroundMinutes: number | null
  /** How many decisions `avgTurnaroundMinutes` is the mean of. */
  turnaroundSampled: number
  /** Job cards sitting at `qc` now. Not windowed: the current queue. */
  awaitingQc: number
  /** The window's decisions, newest first, at most `limit`. */
  recent: QcCheck[]
}

/** A whole percent, or null when there is nothing to divide by. */
export function qcPercent(part: number, whole: number): number | null {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return null
  return Math.round((part / whole) * 100)
}
