/** Workshop operations A (BLK-013 wave 2, pack AC) — bays, QC photos,
 *  checklists, walkarounds, tyres, storage and loaner cars.
 *
 *  Nine feature-map screens showed a zero-stat kit or an honest GapCard. Each
 *  now reads a real, tenant-isolated table (`server/drizzle/0042_workshop_ops_a.sql`)
 *  or, where the data already lived somewhere, that place:
 *
 *   - Service templates ARE `canned_jobs` (`./cannedJob.ts`) — no second table.
 *   - Live service tracking IS `job_cards.stage` — no second table.
 *   - QC outcomes ARE the `qc → delivery` / `qc → repair` transitions in the
 *     append-only audit trail — no second table; only QC *photos* are new.
 *
 *  Recorded vs derived, decided once here so neither side re-decides it:
 *
 *   - A bay records whether it is in service (`active` / `blocked`). Whether it
 *     is *occupied* is derived from the live job card that holds it
 *     (`job_cards.bay_id`), so the board cannot disagree with the workshop.
 *   - A loaner records whether it is available for service (`available` /
 *     `maintenance` / `retired`). Whether it is *on loan* is derived from its
 *     open agreement.
 *   - A storage slot records its rate. Whether it is *occupied* is derived from
 *     its un-released stored item.
 *
 *  The pure rules at the bottom (DOT decoding, storage days and fees, checklist
 *  tallies) are here because both the server (which enforces them) and a
 *  client (which previews them) need the same answer.
 */
import { z } from 'zod'
import { halalas, nonEmpty, ulid } from '../primitives'
import { odometerOverride } from './odometer'

/* ─────────────────────────────────────────────────────────── service bays */

export const serviceBayKind = z.enum(['general', 'lift', 'alignment', 'diagnostic', 'wash'])
export type ServiceBayKind = z.infer<typeof serviceBayKind>

/** The bay's own state. Deliberately no `occupied`: occupancy is derived from
 *  the live job card holding the bay, and a recorded flag would be a second,
 *  drifting answer to a question `job_cards` already answers. */
export const serviceBayStatus = z.enum(['active', 'blocked'])
export type ServiceBayStatus = z.infer<typeof serviceBayStatus>

export const serviceBayCreate = z.object({
  /** `B1` — the code painted above the bay. Server-assigned (`BAY-01`) when
   *  omitted. */
  code: z.string().trim().min(1).max(16).optional(),
  name: nonEmpty.max(120),
  nameAr: z.string().max(120).optional(),
  kind: serviceBayKind.optional(),
  status: serviceBayStatus.optional(),
  /** Why the bay is out of service. Kept when a bay returns to service so the
   *  last reason is still readable; `blockedSince` is what says it is current. */
  blockedReason: z.string().max(300).optional(),
  notes: z.string().max(2000).optional(),
})
export type ServiceBayCreate = z.infer<typeof serviceBayCreate>

/** `code` is not renamed by a PATCH: it is what a job card's bay is read by on
 *  the floor. */
export const serviceBayUpdate = serviceBayCreate.partial().omit({ code: true })
export type ServiceBayUpdate = z.infer<typeof serviceBayUpdate>

/** `PUT /jobs/:id/bay` — put a job card in a bay, or take it out (`null`). */
export const jobBayAssignBody = z.object({ bayId: ulid.nullable() })
export type JobBayAssignBody = z.infer<typeof jobBayAssignBody>

/** The job stages in which a car physically occupies a bay. From `delivery`
 *  on, the stage machine only moves forward (`JOB_STAGE_TRANSITIONS`), so the
 *  bay is freed by the job leaving these stages — nothing has to remember to
 *  clear it. Mirrored in the partial unique index `job_cards_live_bay_idx`. */
export const BAY_OCCUPYING_STAGES = ['checkin', 'inspection', 'estimate', 'repair', 'qc'] as const

/* ─────────────────────────────────────────────── workshop photos (A1 store) */

/** What a photo evidences. One table, two parents, so the byte-serving route
 *  and its gate exist once. */
export const workshopPhotoPurpose = z.enum(['walkaround', 'qc'])
export type WorkshopPhotoPurpose = z.infer<typeof workshopPhotoPurpose>

/** Photos only. Walkaround and QC evidence is a still image; the DVHC store
 *  also takes video, which is why this allowlist lives beside it rather than
 *  re-using it (`server/src/storage/workshop-photos.ts`). */
export const WORKSHOP_PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export const WORKSHOP_PHOTO_MAX_BYTES = 10 * 1024 * 1024

/* ─────────────────────────────────────────────────────────── checklists */

/** A checklist point's stable key — what a completed checklist's result is
 *  matched to, so renaming a label never orphans a recorded answer. */
const checklistItemKey = z
  .string()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9][a-z0-9_-]*$/, 'use lowercase letters, digits, "-" or "_"')

/** What a point asks for beside its verdict: nothing more (`check`), a figure
 *  in millimetres (`mm`), or a short text such as a tyre's DOT code (`text`). */
export const checklistItemKind = z.enum(['check', 'mm', 'text'])
export type ChecklistItemKind = z.infer<typeof checklistItemKind>

/** The largest reading accepted, in hundredths of a millimetre (100 mm). It
 *  refuses a typo; what a reading means is the verdict beside it. */
export const CHECKLIST_READING_MAX_HUNDREDTHS = 10_000

export const checklistTemplateItem = z.object({
  key: checklistItemKey,
  label: nonEmpty.max(120),
  labelAr: z.string().max(120).optional(),
  /** The heading the point is listed under («Brakes»). Points without one are
   *  listed together, which is every template written before sections. */
  section: nonEmpty.max(64).optional(),
  sectionAr: z.string().max(64).optional(),
  /** Absent reads as `check`, a verdict alone. */
  kind: checklistItemKind.optional(),
  /** A checklist cannot be completed while a required photo is missing, unless
   *  the point is answered "not applicable". Absent means not required. */
  photoRequired: z.boolean().optional(),
})
export type ChecklistTemplateItem = z.infer<typeof checklistTemplateItem>

const checklistItems = z
  .array(checklistTemplateItem)
  .min(1, 'a checklist needs at least one point')
  .max(60)
  .superRefine((items, ctx) => {
    const seen = new Set<string>()
    items.forEach((item, index) => {
      if (seen.has(item.key)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `duplicate key "${item.key}"`, path: [index, 'key'] })
      }
      seen.add(item.key)
    })
  })

export const checklistTemplateCreate = z.object({
  name: nonEmpty.max(160),
  nameAr: z.string().max(160).optional(),
  items: checklistItems,
  active: z.boolean().optional(),
})
export type ChecklistTemplateCreate = z.infer<typeof checklistTemplateCreate>

export const checklistTemplateUpdate = checklistTemplateCreate.partial()
export type ChecklistTemplateUpdate = z.infer<typeof checklistTemplateUpdate>

export const checklistResult = z.enum(['pass', 'attention', 'fail', 'na'])
export type ChecklistResult = z.infer<typeof checklistResult>

export const checklistAnswer = z.object({
  key: checklistItemKey,
  result: checklistResult,
  note: z.string().max(500).optional(),
  /** An `mm` point's reading, in integer hundredths of a millimetre. */
  hundredths: z.number().int().nonnegative().max(CHECKLIST_READING_MAX_HUNDREDTHS).optional(),
  /** A `text` point's text. */
  text: nonEmpty.max(200).optional(),
})
export type ChecklistAnswer = z.infer<typeof checklistAnswer>

export const vehicleChecklistStatus = z.enum(['in_progress', 'completed'])
export type VehicleChecklistStatus = z.infer<typeof vehicleChecklistStatus>

/** `POST /vehicle-checklists`. At least one of `jobCardId` / `vehicleId`: a
 *  checklist is always *of* something. `complete: true` demands an answer for
 *  every point of the template. */
export const vehicleChecklistCreate = z
  .object({
    templateId: ulid,
    jobCardId: ulid.optional(),
    vehicleId: ulid.optional(),
    answers: z.array(checklistAnswer).max(60).default([]),
    complete: z.boolean().optional(),
  })
  .refine((v) => Boolean(v.jobCardId || v.vehicleId), {
    message: 'Name the job card or the vehicle this checklist is for.',
    path: ['jobCardId'],
  })
export type VehicleChecklistCreate = z.infer<typeof vehicleChecklistCreate>

/** `POST /vehicle-checklists/:id/answers` — record more answers on an
 *  in-progress checklist; a completed one is closed. */
export const vehicleChecklistAnswerBody = z.object({
  answers: z.array(checklistAnswer).min(1).max(60),
  complete: z.boolean().optional(),
})
export type VehicleChecklistAnswerBody = z.infer<typeof vehicleChecklistAnswerBody>

/* ─────────────────────────────────────────────────────────── walkarounds */

export const walkaroundKind = z.enum(['checkin', 'checkout'])
export type WalkaroundKind = z.infer<typeof walkaroundKind>

export const walkaroundDamageZone = z.enum([
  'front',
  'rear',
  'left',
  'right',
  'roof',
  'bonnet',
  'boot',
  'windscreen',
  'wheels',
  'interior',
])
export type WalkaroundDamageZone = z.infer<typeof walkaroundDamageZone>

export const damageKind = z.enum(['scratch', 'dent', 'crack', 'chip', 'scuff', 'missing', 'other'])
export type DamageKind = z.infer<typeof damageKind>

export const damageMark = z.object({
  zone: walkaroundDamageZone,
  kind: damageKind,
  note: z.string().max(300).optional(),
})
export type DamageMark = z.infer<typeof damageMark>

/** Fuel as eighths of a tank — the gauge's own resolution, an integer. */
export const fuelEighths = z.number().int().min(0).max(8)

export const walkaroundCreate = z
  .object({
    jobCardId: ulid.optional(),
    vehicleId: ulid.optional(),
    kind: walkaroundKind.default('checkin'),
    odometerKm: z.number().int().min(0).max(5_000_000).optional(),
    odometerOverride: odometerOverride.optional(),
    fuelEighths: fuelEighths.optional(),
    damage: z.array(damageMark).max(60).default([]),
    notes: z.string().max(2000).optional(),
  })
  .refine((v) => Boolean(v.jobCardId || v.vehicleId), {
    message: 'Name the job card or the vehicle this walkaround is of.',
    path: ['jobCardId'],
  })
export type WalkaroundCreate = z.infer<typeof walkaroundCreate>

/* ─────────────────────────────────────────────────────────────── tyres */

export const tyreSeason = z.enum(['summer', 'winter', 'all_season'])
export type TyreSeason = z.infer<typeof tyreSeason>

/** Where the set is. `stored` is a label the workshop sets; the storage ledger
 *  (`stored_items`) is what says *which slot* it is in. */
export const tyreSetStatus = z.enum(['fitted', 'stored', 'disposed'])
export type TyreSetStatus = z.infer<typeof tyreSetStatus>

export const tyrePosition = z.enum(['fl', 'fr', 'rl', 'rr', 'spare'])
export type TyrePosition = z.infer<typeof tyrePosition>

/** The DOT date code: four digits, week then two-digit year (`2523` = week 25
 *  of 2023). Validated by `decodeDotDate`, not just by shape. */
export const dotCode = z
  .string()
  .regex(/^\d{4}$/, 'a DOT date code is four digits: week then year, e.g. 2523')
  .refine((code) => decodeDotDate(code) !== null, 'week must be 01–53')

export const tyreSetCreate = z.object({
  vehicleId: ulid,
  label: nonEmpty.max(80),
  season: tyreSeason.optional(),
  status: tyreSetStatus.optional(),
  notes: z.string().max(2000).optional(),
})
export type TyreSetCreate = z.infer<typeof tyreSetCreate>

/** A set does not move to another vehicle through a PATCH. */
export const tyreSetUpdate = tyreSetCreate.partial().omit({ vehicleId: true })
export type TyreSetUpdate = z.infer<typeof tyreSetUpdate>

export const tyreCreate = z.object({
  tyreSetId: ulid,
  position: tyrePosition,
  brand: nonEmpty.max(60),
  /** `235/45 R18` — as moulded on the sidewall. */
  size: nonEmpty.max(24),
  dotCode: dotCode.optional(),
})
export type TyreCreate = z.infer<typeof tyreCreate>

export const tyreUpdate = tyreCreate.partial().omit({ tyreSetId: true })
export type TyreUpdate = z.infer<typeof tyreUpdate>

/** Tread depth in **tenths of a millimetre** — `72` is 7.2 mm. An integer, so
 *  a depth never picks up float noise; 30 mm is far above any road tyre. */
export const treadTenths = z.number().int().min(0).max(300)

export const tyreMeasurementCreate = z.object({
  treadTenthsMm: treadTenths,
  pressureKpa: z.number().int().min(0).max(1000).optional(),
  jobCardId: ulid.optional(),
  note: z.string().max(300).optional(),
})
export type TyreMeasurementCreate = z.infer<typeof tyreMeasurementCreate>

/** 1.6 mm — the legal minimum tread depth in the GCC and the EU. A tyre whose
 *  latest measurement is below it is reported as below the limit. */
export const LEGAL_MIN_TREAD_TENTHS = 16

/* ─────────────────────────────────────────────────────────── storage */

export const storageSlotKind = z.enum(['vehicle', 'tyre', 'mixed'])
export type StorageSlotKind = z.infer<typeof storageSlotKind>

export const storageSlotStatus = z.enum(['active', 'closed'])
export type StorageSlotStatus = z.infer<typeof storageSlotStatus>

export const storageSlotCreate = z.object({
  code: z.string().trim().min(1).max(16).optional(),
  name: nonEmpty.max(120),
  kind: storageSlotKind.optional(),
  status: storageSlotStatus.optional(),
  /** The slot's standard daily rate, in halalas. Copied onto an item at
   *  check-in so a later rate change never re-prices a car already stored. */
  dailyRateHalalas: halalas.optional(),
  notes: z.string().max(2000).optional(),
})
export type StorageSlotCreate = z.infer<typeof storageSlotCreate>

export const storageSlotUpdate = storageSlotCreate.partial().omit({ code: true })
export type StorageSlotUpdate = z.infer<typeof storageSlotUpdate>

export const storedItemKind = z.enum(['vehicle', 'tyre_set'])
export type StoredItemKind = z.infer<typeof storedItemKind>

export const storedItemStatus = z.enum(['stored', 'released'])
export type StoredItemStatus = z.infer<typeof storedItemStatus>

/** Releasing an item fixes its storage fee, so it is final; the same car or
 *  tyre set coming back is a new check-in. */
export const STORED_ITEM_STATUS_TRANSITIONS: Readonly<Record<StoredItemStatus, readonly StoredItemStatus[]>> = {
  stored: ['released'],
  released: [],
}

/** `POST /vehicle-storage/items` — check an item into a slot. */
export const storageCheckInBody = z
  .object({
    slotId: ulid,
    kind: storedItemKind,
    vehicleId: ulid.optional(),
    tyreSetId: ulid.optional(),
    /** Defaults to the slot's rate. */
    dailyRateHalalas: halalas.optional(),
    notes: z.string().max(2000).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.kind === 'vehicle' && !v.vehicleId) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Name the vehicle being stored.', path: ['vehicleId'] })
    }
    if (v.kind === 'tyre_set' && !v.tyreSetId) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Name the tyre set being stored.', path: ['tyreSetId'] })
    }
  })
export type StorageCheckInBody = z.infer<typeof storageCheckInBody>

/* ─────────────────────────────────────────────────────────── loaners */

/** The car's own state. Deliberately no `on_loan`: that is derived from the
 *  open agreement, so it cannot say "available" while a customer drives it. */
export const loanerStatus = z.enum(['available', 'maintenance', 'retired'])
export type LoanerStatus = z.infer<typeof loanerStatus>

export const loanerVehicleCreate = z.object({
  plate: z.string().trim().min(3).max(16),
  makeModel: nonEmpty.max(160),
  vin: z.string().trim().length(17).optional(),
  status: loanerStatus.optional(),
  mileageKm: z.number().int().min(0).max(5_000_000).optional(),
  fuelEighths: fuelEighths.optional(),
  notes: z.string().max(2000).optional(),
})
export type LoanerVehicleCreate = z.infer<typeof loanerVehicleCreate>

/** Mileage and fuel move only through an agreement's return, so the odometer
 *  on the record is the one the last customer handed back. Strict, so a PATCH
 *  that tries to set either is refused with a 400 rather than silently
 *  stripped — the caller learns the odometer is not theirs to type. */
export const loanerVehicleUpdate = loanerVehicleCreate
  .partial()
  .omit({ plate: true, mileageKm: true, fuelEighths: true })
  .strict()
export type LoanerVehicleUpdate = z.infer<typeof loanerVehicleUpdate>

export const loanerAgreementStatus = z.enum(['out', 'returned', 'cancelled'])
export type LoanerAgreementStatus = z.infer<typeof loanerAgreementStatus>

/** A loan ends when the car comes back. `cancelled` is in the enum but nothing
 *  writes it, so no move leads there. */
export const LOANER_AGREEMENT_STATUS_TRANSITIONS: Readonly<Record<LoanerAgreementStatus, readonly LoanerAgreementStatus[]>> = {
  out: ['returned'],
  returned: [],
  cancelled: [],
}

/** `POST /loaners/agreements` — hand a loaner to a customer. Out-mileage and
 *  out-fuel are read from the car's record, not typed: they are the figures
 *  the previous return recorded. */
export const loanerIssueBody = z.object({
  loanerId: ulid,
  customerId: ulid.optional(),
  customerName: nonEmpty.max(200),
  jobCardId: ulid.optional(),
  dueAt: z.string().datetime({ offset: true }),
  notes: z.string().max(2000).optional(),
})
export type LoanerIssueBody = z.infer<typeof loanerIssueBody>

export const loanerReturnBody = z.object({
  inMileageKm: z.number().int().min(0).max(5_000_000),
  inFuelEighths: fuelEighths,
  notes: z.string().max(2000).optional(),
})
export type LoanerReturnBody = z.infer<typeof loanerReturnBody>

/* ─────────────────────────────────────────────────────────── pure rules */

export interface DotDate {
  week: number
  year: number
}

/** `"2523"` → `{ week: 25, year: 2023 }`, or null for anything that is not a
 *  real DOT date code. Two-digit years are read as 2000–2099: the four-digit
 *  code was introduced in 2000, so a pre-2000 tyre carries a three-digit code
 *  this rejects rather than misreads. */
export function decodeDotDate(code: string): DotDate | null {
  if (!/^\d{4}$/.test(code)) return null
  const week = Number(code.slice(0, 2))
  const year = 2000 + Number(code.slice(2, 4))
  if (week < 1 || week > 53) return null
  return { week, year }
}

/** Whole months between a tyre's manufacture week and `at`, or null when the
 *  code does not decode. The week is resolved to its Monday (ISO-8601), so the
 *  age is exact to the week the code can express and no finer. */
export function tyreAgeMonths(code: string, at: Date): number | null {
  const dot = decodeDotDate(code)
  if (!dot) return null
  /* ISO week 1 is the week with the year's first Thursday. */
  const jan4 = new Date(Date.UTC(dot.year, 0, 4))
  const isoDay = jan4.getUTCDay() || 7
  const week1Monday = Date.UTC(dot.year, 0, 4 - isoDay + 1)
  const made = new Date(week1Monday + (dot.week - 1) * 7 * 86_400_000)
  const months =
    (at.getUTCFullYear() - made.getUTCFullYear()) * 12 + (at.getUTCMonth() - made.getUTCMonth()) -
    (at.getUTCDate() < made.getUTCDate() ? 1 : 0)
  return Math.max(0, months)
}

const DAY_MS = 86_400_000

/** Chargeable storage days: every started day counts, and a check-in released
 *  the same minute is still one day. Throws on an out before an in, which the
 *  database also refuses (`stored_items_out_after_in`). */
export function storageDays(checkedInAt: Date, checkedOutAt: Date): number {
  const span = checkedOutAt.getTime() - checkedInAt.getTime()
  if (span < 0) throw new Error('checked out before it was checked in')
  return Math.max(1, Math.ceil(span / DAY_MS))
}

/** The fee for a stay, in integer halalas: days × the daily rate agreed at
 *  check-in. Integer in, integer out — never a float SAR. */
export function storageFeeHalalas(checkedInAt: Date, checkedOutAt: Date, dailyRateHalalas: number): number {
  if (!Number.isInteger(dailyRateHalalas) || dailyRateHalalas < 0) {
    throw new Error('the daily rate must be a non-negative integer of halalas')
  }
  return storageDays(checkedInAt, checkedOutAt) * dailyRateHalalas
}

export interface ChecklistTally {
  pass: number
  attention: number
  fail: number
  na: number
  /** Points of the template with no recorded answer. */
  unanswered: number
}

/** Tallies answers against the template's points. An answer whose key is not a
 *  point of the template is refused by the caller before this runs; here it is
 *  simply not counted, so a tally never exceeds the template. */
export function tallyChecklist(
  items: readonly { key: string }[],
  answers: readonly { key: string; result: ChecklistResult }[],
): ChecklistTally {
  const byKey = new Map(answers.map((a) => [a.key, a.result]))
  const tally: ChecklistTally = { pass: 0, attention: 0, fail: 0, na: 0, unanswered: 0 }
  for (const item of items) {
    const result = byKey.get(item.key)
    if (result === undefined) tally.unanswered += 1
    else tally[result] += 1
  }
  return tally
}

/** Merges new answers over recorded ones by key — the later answer to a point
 *  replaces the earlier, and points not mentioned keep theirs. Order follows
 *  the template, so a stored checklist reads in the order it was walked. */
export function mergeChecklistAnswers(
  items: readonly { key: string }[],
  recorded: readonly ChecklistAnswer[],
  incoming: readonly ChecklistAnswer[],
): ChecklistAnswer[] {
  const byKey = new Map<string, ChecklistAnswer>()
  for (const answer of recorded) byKey.set(answer.key, answer)
  for (const answer of incoming) byKey.set(answer.key, answer)
  const merged: ChecklistAnswer[] = []
  for (const item of items) {
    const answer = byKey.get(item.key)
    if (answer) merged.push(answer)
  }
  return merged
}

/** What stops an answer from being recorded on its point, or `null`: a reading
 *  on a point that takes none, a text on a point that takes none, or either
 *  beside "not applicable" — a point that does not apply was not measured. */
export function checklistAnswerConflict(
  item: Pick<ChecklistTemplateItem, 'kind'>,
  answer: Pick<ChecklistAnswer, 'result' | 'hundredths' | 'text'>,
): 'hundredths' | 'text' | null {
  if (answer.hundredths !== undefined && (item.kind !== 'mm' || answer.result === 'na')) return 'hundredths'
  if (answer.text !== undefined && (item.kind !== 'text' || answer.result === 'na')) return 'text'
  return null
}

export type ChecklistGap = 'answer' | 'reading' | 'text' | 'photo'

/** What a point still needs before its checklist can be completed. A point
 *  answered "not applicable" needs nothing more. */
export function checklistPointGaps(
  item: Pick<ChecklistTemplateItem, 'kind' | 'photoRequired'>,
  answer: Pick<ChecklistAnswer, 'result' | 'hundredths' | 'text'> | undefined,
  hasPhoto: boolean,
): ChecklistGap[] {
  if (!answer) return ['answer']
  if (answer.result === 'na') return []
  const gaps: ChecklistGap[] = []
  if (item.kind === 'mm' && answer.hundredths === undefined) gaps.push('reading')
  if (item.kind === 'text' && !answer.text) gaps.push('text')
  if (item.photoRequired && !hasPhoto) gaps.push('photo')
  return gaps
}

/** The template hint is drawn from completed checklists only, and only once a
 *  point has been answered this often and set aside this share of the time. */
export const CHECKLIST_HINT_MIN_ANSWERS = 10
export const CHECKLIST_HINT_MIN_PERCENT = 20
