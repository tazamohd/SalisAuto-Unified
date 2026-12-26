/** Staff scheduling and performance reviews (BLK-013, pack U).
 *
 *  `app/src/screens/hr/StaffGap.tsx` named two collections nothing served —
 *  `staffSchedules` and `performanceReviews`. These are their boundary schemas,
 *  plus the catalogue a review is rated against (`performanceCriteria`).
 *
 *  ─── Shifts ────────────────────────────────────────────────────────────────
 *
 *  A shift is a `workDate` plus `startMinute`/`endMinute`, minutes from that
 *  day's midnight. An overnight shift runs `endMinute` past 1440, never more
 *  than 24 hours after its start, so 22:00 → 06:00 is `(1320, 1800)` on the day
 *  it starts. The refinement below mirrors the SQL CHECKs in
 *  `drizzle/0040_staff_scheduling_reviews.sql` so a bad shape is a 400 naming
 *  the field rather than a constraint error. Overlap with the same employee's
 *  other shifts is `rules/hr.ts`'s `checkShiftFree`, run by the writer, and an
 *  exclusion constraint in the database behind it.
 *
 *  `branchId` is not an input: it is server-owned (`SERVER_OWNED_KEYS`), and the
 *  writer takes it from the employee. `publishedAt` is not an input either — it
 *  is derived from the `published` flag, the same discipline
 *  `training_courses.published_at` follows.
 *
 *  ─── Reviews ───────────────────────────────────────────────────────────────
 *
 *  A review rates one employee over one period, `{criterionCode: 1..5}` per
 *  criterion, and moves draft → submitted → acknowledged. Neither move is an
 *  edit: submit is `POST /performance-reviews/:id/submit` (the reviewer, or HR
 *  holding `performance:a`) and acknowledge is
 *  `POST /performance-reviews/:id/acknowledge` (the employee reviewed, and
 *  nobody else). So `status`, `reviewerId`, `submittedAt` and `employeeUserId`
 *  are absent from the create and update schemas — the server owns them.
 */
import { z } from 'zod'
import { calendarDay, isoDate, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'

/* ------------------------------------------------------------------ shifts */

/** Minutes in a day. A shift starts inside its `workDate` and ends at most one
 *  day later. */
export const MINUTES_PER_DAY = 1440

/** Mirrors `staff_schedules_end_after_start`. Only checked when both ends are
 *  in the body — a PATCH that moves one end is checked by the writer against the
 *  stored other end, and by the CHECK behind it. */
function refineShiftWindow(
  value: { startMinute?: number; endMinute?: number },
  ctx: z.RefinementCtx,
): void {
  const { startMinute, endMinute } = value
  if (startMinute === undefined || endMinute === undefined) return
  if (endMinute <= startMinute) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['endMinute'],
      message: 'A shift must end after it starts. For an overnight shift, send the end past 1440.',
    })
  } else if (endMinute > startMinute + MINUTES_PER_DAY) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['endMinute'],
      message: 'A shift cannot be longer than 24 hours.',
    })
  }
}

const staffScheduleFields = z.object({
  /** A real `employees` row of this tenant (composite FK). */
  employeeId: ulid,
  /* A real day, within years the overlap arithmetic and Postgres both hold. */
  workDate: calendarDay.refine(
    (value) => value >= '1900-01-01' && value <= '2200-12-31',
    'Use a date between 1900 and 2200.',
  ),
  startMinute: z.number().int().min(0).max(MINUTES_PER_DAY - 1),
  endMinute: z.number().int().min(1).max(MINUTES_PER_DAY * 2),
  roleLabel: z.string().max(80).optional(),
  bay: z.string().max(32).optional(),
  published: z.boolean().optional(),
  notes: z.string().max(2000).optional(),
})

export const staffScheduleCreate = staffScheduleFields.superRefine(refineShiftWindow)
export type StaffScheduleCreate = z.infer<typeof staffScheduleCreate>

/** `employeeId` is omitted: a shift is not handed from one person to another by
 *  an edit — delete it and create the other person's, so each roster keeps its
 *  own history and the overlap check runs against the right employee. */
export const staffScheduleUpdate = staffScheduleFields
  .partial()
  .omit({ employeeId: true })
  .superRefine(refineShiftWindow)
export type StaffScheduleUpdate = z.infer<typeof staffScheduleUpdate>

export const staffScheduleRow = appRow({
  employeeId: ulid,
  /** Read from the employee on create, never posted. */
  employeeName: z.string(),
  workDate: z.string(),
  startMinute: z.number().int(),
  endMinute: z.number().int(),
  /** `'08:00'` — formatted at the boundary from `startMinute`. */
  startTime: z.string(),
  /** `'06:00'` for an overnight shift ending the next morning; `overnight`
   *  says which day. */
  endTime: z.string(),
  overnight: z.boolean(),
  roleLabel: z.string().nullable(),
  bay: z.string().nullable(),
  published: z.boolean(),
  publishedAt: z.string().nullable(),
  notes: z.string().nullable(),
})
export type StaffScheduleRow = z.infer<typeof staffScheduleRow>

/* ---------------------------------------------------------------- criteria */

/** The code a rating is stored under. Mirrors
 *  `performance_criteria_code_shape`. */
export const PERFORMANCE_CRITERION_CODE = /^[A-Z][A-Z0-9_]{0,23}$/

export const performanceCriterionCreate = z.object({
  code: z
    .string()
    .regex(PERFORMANCE_CRITERION_CODE, 'A criterion code is upper-case letters, digits and _ (for example QUALITY).'),
  label: nonEmpty.max(120),
  labelAr: z.string().max(120).optional(),
  description: z.string().max(2000).optional(),
  sort: z.number().int().min(0).max(10_000).optional(),
  active: z.boolean().optional(),
})
export type PerformanceCriterionCreate = z.infer<typeof performanceCriterionCreate>

/** `code` is omitted: it is the key every stored rating uses, so renaming it
 *  would orphan them. Retire a criterion with `active: false` instead. */
export const performanceCriterionUpdate = performanceCriterionCreate.partial().omit({ code: true })
export type PerformanceCriterionUpdate = z.infer<typeof performanceCriterionUpdate>

export const performanceCriterionRow = appRow({
  code: z.string(),
  label: z.string(),
  labelAr: z.string().nullable(),
  description: z.string().nullable(),
  sort: z.number().int(),
  active: z.boolean(),
})
export type PerformanceCriterionRow = z.infer<typeof performanceCriterionRow>

/* ----------------------------------------------------------------- reviews */

export const performanceReviewStatus = z.enum(['draft', 'submitted', 'acknowledged'])
export type PerformanceReviewStatus = z.infer<typeof performanceReviewStatus>

/** The review lifecycle (enforced by `checkTransition('performanceReview', …)`).
 *
 *  Forward only. A submitted review is frozen — it is what the employee is
 *  shown — and `acknowledged` is final: the employee has read it. There is no
 *  "return to draft": nothing asked for one, and a review quietly rewritten
 *  after the employee saw it is the thing a frozen submission prevents. */
export const PERFORMANCE_REVIEW_STATUS_TRANSITIONS: Readonly<
  Record<PerformanceReviewStatus, readonly PerformanceReviewStatus[]>
> = {
  draft: ['submitted'],
  submitted: ['acknowledged'],
  acknowledged: [],
}

/** One rating: an integer from 1 to 5, keyed by criterion code. Mirrors the
 *  SQL `performance_ratings_valid` CHECK. Which codes are allowed is the
 *  writer's check against the organisation's active criteria. */
export const performanceRatings = z.record(
  z.string().regex(PERFORMANCE_CRITERION_CODE, 'not a criterion code'),
  z.number().int('a rating is a whole number from 1 to 5').min(1).max(5),
)
export type PerformanceRatings = z.infer<typeof performanceRatings>

function refinePeriod(value: { periodStart?: string; periodEnd?: string }, ctx: z.RefinementCtx): void {
  if (value.periodStart && value.periodEnd && value.periodEnd < value.periodStart) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['periodEnd'],
      message: 'A review period cannot end before it starts.',
    })
  }
}

export const performanceReviewCreate = z
  .object({
    employeeId: ulid,
    periodStart: isoDate,
    periodEnd: isoDate,
    /** A draft may be partial; submission requires every active criterion. */
    ratings: performanceRatings.optional(),
    comments: z.string().max(4000).optional(),
  })
  .superRefine(refinePeriod)
export type PerformanceReviewCreate = z.infer<typeof performanceReviewCreate>

/** A draft's content. No `employeeId` (a review of the wrong person is
 *  deleted, not re-pointed). `status` is accepted **only so it can be refused
 *  by name**: both moves are actions, the lifecycle's `editable` list is empty,
 *  and the server's lifecycle guard answers a PATCH carrying a status with a
 *  422 and the edit hint — where stripping it here would have turned the
 *  request into a silent 200 no-op. */
export const performanceReviewUpdate = z
  .object({
    status: performanceReviewStatus.optional(),
    ratings: performanceRatings.optional(),
    comments: z.string().max(4000).optional(),
    periodStart: isoDate.optional(),
    periodEnd: isoDate.optional(),
  })
  .superRefine(refinePeriod)
export type PerformanceReviewUpdate = z.infer<typeof performanceReviewUpdate>

/** The employee's acknowledgement: that they have read it, and optionally what
 *  they want on the record about it. Not agreement. */
export const performanceAcknowledgeBody = z.object({
  employeeComment: z.string().max(2000).optional(),
})
export type PerformanceAcknowledgeBody = z.infer<typeof performanceAcknowledgeBody>

export const performanceReviewRow = appRow({
  employeeId: ulid,
  employeeName: z.string(),
  reviewerId: z.string(),
  reviewerName: z.string(),
  periodStart: z.string(),
  periodEnd: z.string(),
  ratings: z.record(z.string(), z.number().int().min(1).max(5)),
  /** The mean of the recorded ratings to one decimal, derived at the boundary
   *  and never stored; null when nothing is rated yet — never a 0. */
  averageRating: z.number().nullable(),
  comments: z.string().nullable(),
  employeeComment: z.string().nullable(),
  status: performanceReviewStatus,
  submittedAt: z.string().nullable(),
  acknowledgedAt: z.string().nullable(),
})
export type PerformanceReviewRow = z.infer<typeof performanceReviewRow>

/** The mean of a review's ratings, to one decimal; null for none. One
 *  definition for the presenter and the screen. */
export function averageRating(ratings: Readonly<Record<string, number>> | null | undefined): number | null {
  const values = Object.values(ratings ?? {}).filter((v) => typeof v === 'number' && Number.isFinite(v))
  if (values.length === 0) return null
  return Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10
}
/* ------------------------------------------------------- staff accounts */

/** What `POST /admin/staff` may warn about, and why a warning is not a
 *  refusal.
 *
 *  A duplicate name is a fact about the organization, not about the request:
 *  two members of staff may be called the same thing, and an account whose
 *  name is already in use is still an account the administrator asked for.
 *  So the answer carries a warning and the account is created - the caller
 *  must never read a warning as a failure, and must never roll the account
 *  back because of one.
 *
 *  The code is what a client branches on; the message is the server's own
 *  sentence for a client that does not translate. */
export const staffCreationWarningCode = z.enum(['duplicate_name'])
export type StaffCreationWarningCode = z.infer<typeof staffCreationWarningCode>

export const staffCreationWarning = z.object({
  code: staffCreationWarningCode,
  /** The name that is already in use, so the screen can name it. */
  name: z.string(),
  /** The server's sentence, in English. */
  message: z.string(),
})
export type StaffCreationWarning = z.infer<typeof staffCreationWarning>

/** `POST /admin/staff` - the account that was made.
 *
 *  Two modes, chosen by the caller: `direct` is active at once and hands
 *  back a temporary password shown once, and `invite` is pending until the
 *  new hire sets their own. `warnings` is on both, and empty when there is
 *  nothing to say. */
export const staffUserCreated = z.object({
  mode: z.enum(['direct', 'invite']),
  user: z.object({
    id: z.string(),
    email: z.string(),
    name: z.string(),
    role: z.string(),
    baseRole: z.string(),
    orgId: z.string(),
    branchId: z.string().nullable(),
    mustChangePassword: z.boolean().optional(),
    status: z.string().optional(),
    expiresAt: z.string().nullable().optional(),
  }),
  /** `direct` only, and shown once. */
  temporaryPassword: z.string().optional(),
  /** `invite` only: when the invitation runs out. */
  expiresAt: z.string().optional(),
  warnings: z.array(staffCreationWarning),
})
export type StaffUserCreated = z.infer<typeof staffUserCreated>

