/** Shift templates and staff rotation.
 *
 *  A template is a named shift (times as minutes from midnight, the same shape
 *  as a rostered shift in `entities/staff.ts`). A pattern is a repeating cycle
 *  of days for one branch, each day a template or rest. An assignment puts one
 *  employee on a pattern for a period. Generation turns assignments into draft
 *  `staffSchedules` rows; publishing them is the existing shift action.
 *
 *  `branchId` is an input here, unlike on a shift: a pattern is planned for a
 *  branch, and a template with none belongs to the whole organisation. The
 *  server decides who may name which. */
import { z } from 'zod'
import { calendarDay, nonEmpty, ulid } from '../primitives'
import { inclusiveDays, ROTATION_MAX_CYCLE_DAYS, ROTATION_MAX_RANGE_DAYS } from '../rules/rotation'

/** A day a roster can plausibly name. A real day outside it (year 0, year
 *  9999) is still refused by the database, or by the arithmetic around it. */
const rotationDay = calendarDay.refine(
  (value) => value >= '1900-01-01' && value <= '2200-12-31',
  'Use a date between 1900 and 2200.',
)

const name = nonEmpty.max(120)
const nameAr = z.string().max(120).nullable()

/* -------------------------------------------------------------- templates */

const templateFields = z.object({
  code: z
    .string()
    .regex(/^[A-Z0-9][A-Z0-9_-]{0,15}$/, 'Use up to 16 capital letters, digits, "-" or "_".'),
  name,
  nameAr: nameAr.optional(),
  startMinute: z.number().int().min(0).max(1439),
  endMinute: z.number().int().min(1).max(2880),
  breakMinutes: z.number().int().min(0).max(1439).optional(),
  roleLabel: z.string().max(80).nullable().optional(),
  active: z.boolean().optional(),
})

export const shiftTemplateCreate = templateFields.extend({ branchId: ulid.nullable().optional() }).strict()
export type ShiftTemplateCreate = z.infer<typeof shiftTemplateCreate>

/** A template does not move between branches: patterns already point at it. */
export const shiftTemplateUpdate = templateFields.partial().strict()
export type ShiftTemplateUpdate = z.infer<typeof shiftTemplateUpdate>

/* --------------------------------------------------------------- patterns */

/** One entry per day of the cycle, in order: a template id, or null for rest. */
const patternDays = z
  .array(ulid.nullable())
  .min(1)
  .max(ROTATION_MAX_CYCLE_DAYS)
  .refine((days) => days.some((day) => day !== null), 'A pattern needs at least one working day.')

const patternFields = z.object({
  name,
  nameAr: nameAr.optional(),
  /** The date that is day 1 of the cycle. */
  anchorDate: rotationDay,
  days: patternDays,
  active: z.boolean().optional(),
  notes: z.string().max(2000).nullable().optional(),
})

export const rotationPatternCreate = patternFields.extend({ branchId: ulid }).strict()
export type RotationPatternCreate = z.infer<typeof rotationPatternCreate>

export const rotationPatternUpdate = patternFields.partial().strict()
export type RotationPatternUpdate = z.infer<typeof rotationPatternUpdate>

/* ------------------------------------------------------------ assignments */

const offsetDays = z.number().int().min(0).max(ROTATION_MAX_CYCLE_DAYS - 1)

export const rotationAssignmentCreate = z
  .object({
    patternId: ulid,
    employeeId: ulid,
    offsetDays: offsetDays.optional(),
    effectiveFrom: rotationDay,
    effectiveTo: rotationDay.nullable().optional(),
  })
  .strict()
export type RotationAssignmentCreate = z.infer<typeof rotationAssignmentCreate>

export const rotationAssignmentUpdate = z
  .object({
    offsetDays: offsetDays.optional(),
    effectiveFrom: rotationDay.optional(),
    effectiveTo: rotationDay.nullable().optional(),
  })
  .strict()
export type RotationAssignmentUpdate = z.infer<typeof rotationAssignmentUpdate>

/* ------------------------------------------------------------- generation */

export const rotationGenerate = z
  .object({ branchId: ulid, from: rotationDay, to: rotationDay })
  .strict()
  .superRefine(({ from, to }, ctx) => {
    const days = inclusiveDays(from, to)
    /* Not a date at all: its own field already says so. */
    if (Number.isNaN(days)) return
    if (days < 1) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['to'], message: 'The last day cannot be before the first.' })
    } else if (days > ROTATION_MAX_RANGE_DAYS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['to'],
        message: `Generate at most ${ROTATION_MAX_RANGE_DAYS} days at a time.`,
      })
    }
  })
export type RotationGenerate = z.infer<typeof rotationGenerate>

/* ---------------------------------------------------------------- answers */

export interface ShiftTemplate {
  id: string
  branchId: string | null
  code: string
  name: string
  nameAr: string | null
  startMinute: number
  endMinute: number
  breakMinutes: number
  roleLabel: string | null
  active: boolean
}

export interface RotationPattern {
  id: string
  branchId: string
  name: string
  nameAr: string | null
  anchorDate: string
  days: (string | null)[]
  active: boolean
  notes: string | null
}

export interface RotationAssignment {
  id: string
  patternId: string
  employeeId: string
  employeeName: string
  offsetDays: number
  effectiveFrom: string
  effectiveTo: string | null
}

export interface RotationOverview {
  templates: ShiftTemplate[]
  patterns: RotationPattern[]
  assignments: RotationAssignment[]
}

export interface RotationShift {
  employeeName: string
  workDate: string
  startMinute: number
  endMinute: number
}

/** What a generation did, or (for a preview) would do. `skippedClash` is one
 *  number on purpose: saying whose shift, where or when it clashed with would
 *  disclose rosters the caller may not be allowed to read. */
export interface RotationResult {
  created: number
  /** Earlier rotation drafts in the range that this run removed first. */
  replaced: number
  skippedClash: number
  skippedLeave: number
  /** Rotation days left alone: published, or edited, moved or deleted by hand. */
  kept: number
  /** Assigned people who are no longer active at this branch. */
  skippedPeople: number
  shifts: RotationShift[]
}
