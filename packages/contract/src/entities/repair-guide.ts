/** Repair guides (0213): the workshop's own step lists, warnings and values,
 *  and the steps ticked while a guide is followed on a job card. Staff only.
 *
 *  A tick keeps the words that were ticked. If a step is reworded afterwards
 *  the tick no longer counts and the step has to be done again: what was
 *  confirmed is not what the guide now asks for. */
import { z } from 'zod'
import { ulid } from '../primitives'
import type { JobStage } from './jobCard'

export const REPAIR_GUIDE_MAX_STEPS = 60
export const REPAIR_GUIDE_MAX_VALUES = 30

/** Text that may be left empty: blank is stored as null, never as "". */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => value || null)

export const repairGuideStep = z.object({
  key: z.string(),
  text: z.string(),
  textAr: z.string().nullable(),
})
export type RepairGuideStep = z.infer<typeof repairGuideStep>

/** One row of "Values and tools". `value` is text: a torque may be a range. */
export const repairGuideValue = z.object({
  label: z.string().trim().min(1, 'Name every value.').max(120),
  labelAr: optionalText(120),
  value: z.string().trim().min(1, 'Every value needs a figure.').max(60),
  unit: optionalText(20),
})
export type RepairGuideValue = z.infer<typeof repairGuideValue>

/** `POST /repair-guides`, and the whole guide again on `PUT /repair-guides/:id`. */
export const repairGuideWrite = z
  .object({
    title: z.string().trim().min(1, 'Give the guide a title.').max(300),
    titleAr: optionalText(300),
    category: optionalText(64),
    vehicle: optionalText(160),
    minutes: z.number().int().min(1).max(6000).nullish().transform((value) => value ?? null),
    torque: optionalText(300),
    torqueAr: optionalText(300),
    bulletin: z.boolean().default(false),
    warning: optionalText(500),
    warningAr: optionalText(500),
    steps: z
      .array(
        z
          .object({
            /** The step's key when it is already on the guide; the server names a new one. */
            key: z.string().max(26).optional(),
            text: z.string().trim().min(1, 'Every step needs its text.').max(500),
            textAr: optionalText(500),
          })
          .strict(),
      )
      .max(REPAIR_GUIDE_MAX_STEPS),
    values: z.array(repairGuideValue.strict()).max(REPAIR_GUIDE_MAX_VALUES),
    tools: optionalText(500),
    toolsAr: optionalText(500),
    partNumber: optionalText(64),
  })
  .strict()
export type RepairGuideWrite = z.output<typeof repairGuideWrite>
export type RepairGuideInput = z.input<typeof repairGuideWrite>

export const repairGuideUpdate = repairGuideWrite.extend({ expectedVersion: z.number().int().positive() })
export type RepairGuideUpdate = z.output<typeof repairGuideUpdate>

/** Where a guide is being followed now, as far as the reader may see. */
export const repairGuideUse = z.object({
  jobCardId: ulid,
  jobCode: z.string(),
  /** Who ticked last. Null when the reader may not see that account. */
  byName: z.string().nullable(),
  at: z.string(),
})
export type RepairGuideUse = z.infer<typeof repairGuideUse>

/** `GET /repair-guides/:id`. */
export const repairGuide = z.object({
  id: ulid,
  code: z.string(),
  version: z.number().int(),
  title: z.string(),
  titleAr: z.string().nullable(),
  category: z.string().nullable(),
  vehicle: z.string().nullable(),
  minutes: z.number().int().nullable(),
  torque: z.string().nullable(),
  torqueAr: z.string().nullable(),
  bulletin: z.boolean(),
  warning: z.string().nullable(),
  warningAr: z.string().nullable(),
  steps: z.array(repairGuideStep),
  /** How many steps the guide has. A guide imported with a count and no step
   *  text has a count here and no `steps`. */
  stepCount: z.number().int().nullable(),
  values: z.array(repairGuideValue),
  tools: z.string().nullable(),
  toolsAr: z.string().nullable(),
  partNumber: z.string().nullable(),
  inUse: repairGuideUse.nullable(),
})
export type RepairGuide = z.infer<typeof repairGuide>

/** One tick on a job card: the words as they stood when it was made. */
export const jobGuideTick = z.object({
  key: z.string(),
  text: z.string(),
  textAr: z.string().nullable(),
  byName: z.string().nullable(),
  at: z.string(),
})
export type JobGuideTick = z.infer<typeof jobGuideTick>

/** `GET /jobs/:id/repair-guides/:guideId`. */
export const jobGuideProgress = z.object({
  jobCardId: ulid,
  jobCode: z.string(),
  guideId: ulid,
  /** Whether steps may still be ticked at the card's stage. */
  open: z.boolean(),
  ticks: z.array(jobGuideTick),
})
export type JobGuideProgress = z.infer<typeof jobGuideProgress>

/** `PUT /jobs/:id/repair-guides/:guideId/steps/:key`. The words come with the
 *  tick so a step reworded on the server since the page loaded is refused
 *  rather than ticked unread. */
export const jobGuideTickWrite = z
  .object({ done: z.boolean(), text: z.string().max(500), textAr: z.string().max(500).nullable() })
  .strict()
export type JobGuideTickWrite = z.infer<typeof jobGuideTickWrite>

/** `GET /jobs/:id/repair-guides`: the guides followed on a card. */
export const jobGuideSummary = z.object({
  guideId: ulid,
  code: z.string(),
  title: z.string(),
  titleAr: z.string().nullable(),
  done: z.number().int(),
  total: z.number().int(),
})
export type JobGuideSummary = z.infer<typeof jobGuideSummary>
export const jobGuideList = z.object({ jobCardId: ulid, rows: z.array(jobGuideSummary) })
export type JobGuideList = z.infer<typeof jobGuideList>

/** The stages at which a card's guides may still be ticked: until the car is
 *  handed over for delivery. */
export function canFollowGuide(stage: JobStage): boolean {
  return stage !== 'delivery' && stage !== 'invoiced' && stage !== 'closed'
}

type Words = Pick<RepairGuideStep, 'text' | 'textAr'>
export function sameStepWords(a: Words, b: Words): boolean {
  return a.text === b.text && a.textAr === b.textAr
}

/** The tick that counts for a step, or undefined: none, or one on other words. */
export function tickFor<T extends Words & { key: string }>(step: RepairGuideStep, ticks: readonly T[]): T | undefined {
  return ticks.find((tick) => tick.key === step.key && sameStepWords(step, tick))
}

export function doneSteps(steps: readonly RepairGuideStep[], ticks: readonly (Words & { key: string })[]): number {
  return steps.filter((step) => tickFor(step, ticks)).length
}

/** Ticks on words the guide no longer has: reworded or removed since. */
export function outdatedTicks<T extends Words & { key: string }>(steps: readonly RepairGuideStep[], ticks: readonly T[]): T[] {
  const counted = new Set(steps.map((step) => tickFor(step, ticks)).filter(Boolean))
  return ticks.filter((tick) => !counted.has(tick))
}
