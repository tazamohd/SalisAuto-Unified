/** Digital Vehicle Health Check — inspection findings and their photo/video
 *  evidence (`DATA_MODEL.md` §DVHC, Sprint 2, P0).
 *
 *  `WorkshopInspection.tsx` used to hold verdicts in local React state only —
 *  no table backed them, so a technician's pass/fail/na walk of the vehicle
 *  evaporated the moment the tab closed, and nothing could link a finding to
 *  an estimate line or show a customer what was actually found. Each row here
 *  is one checklist point on one job card: a category and item, a severity on
 *  the DVHC ladder, evidence attached separately (`inspectionMedia`), and two
 *  notes kept apart on purpose — `internalNote` is shop-only (what the
 *  technician tells the advisor), `customerNote` is what the customer-facing
 *  report shows. RLS lets a customer read the *row* — their own vehicle's
 *  findings, narrowed the same way `job_cards` narrows for them
 *  (`server/drizzle/0018_inspection_findings.sql`) — but `internalNote` is a
 *  *column* that row carries, which RLS cannot deny on its own. The
 *  `FIELD_RULES` entry "Inspection internal notes" hides it from
 *  `customer`/`supplier`, and `server/src/registry.ts`'s `REDACTIONS` nulls it
 *  on the way out of the generic collection route.
 *  `GET /jobs/:id/health-check-report` goes further still: its own SQL select
 *  never names the column at all, so the customer's dedicated report route
 *  never pulls it into memory in the first place.
 */
import { z } from 'zod'
import { halalas, nonEmpty, ulid } from '../primitives'
import { appRow } from './common'

/** OK → unsafe. Mirrors `declinedJobSeverity` plus the "nothing wrong" rung a
 *  health check needs that a declined job, by definition, never is. */
export const inspectionSeverity = z.enum(['ok', 'monitor', 'attention', 'urgent', 'unsafe'])
export type InspectionSeverity = z.infer<typeof inspectionSeverity>

/** What a finding records about its point: a rung of the ladder, or `na`, the
 *  point does not apply to this vehicle. `na` is an answer and not a verdict on
 *  the car, so it is kept off the ladder: nothing ranks it, counts it as a pass
 *  or a failure, prices it or shows it to the customer. */
export const inspectionVerdict = z.enum([...inspectionSeverity.options, 'na'])
export type InspectionVerdict = z.infer<typeof inspectionVerdict>

/** FIX-008 · the readings a technician can measure at an inspection point,
 *  each with the one unit it is measured in and the largest value accepted.
 *
 *  The key fixes the unit: a finding never stores a unit of its own, so a
 *  tread depth cannot be saved in volts. Values are integer **hundredths** of
 *  the unit (2.5 mm is 250, 12.6 V is 1260), the same reason money is halalas:
 *  no binary float is stored. The bounds refuse a typo (25 mm of brake pad, a
 *  140% charge) rather than judge the car; what a reading means for the
 *  verdict is still the technician's call on the severity ladder. */
export const INSPECTION_MEASUREMENTS = {
  pad_thickness: { unit: 'mm', maxHundredths: 2_000 },
  tread_depth: { unit: 'mm', maxHundredths: 2_000 },
  battery_voltage: { unit: 'V', maxHundredths: 2_000 },
  battery_charge: { unit: '%', maxHundredths: 10_000 },
} as const satisfies Record<string, { unit: string; maxHundredths: number }>

export const inspectionMeasurementKey = z.enum(['pad_thickness', 'tread_depth', 'battery_voltage', 'battery_charge'])
export type InspectionMeasurementKey = z.infer<typeof inspectionMeasurementKey>

export const inspectionMeasurement = z
  .object({
    key: inspectionMeasurementKey,
    hundredths: z.number().int().nonnegative(),
  })
  /* Strict: a body that says `unit: 'in'` is refused rather than having the
   * unit dropped and the inches stored as millimetres. */
  .strict()
  .superRefine((value, ctx) => {
    const max = INSPECTION_MEASUREMENTS[value.key].maxHundredths
    if (value.hundredths > max) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['hundredths'],
        message: `${value.key} cannot exceed ${max / 100} ${INSPECTION_MEASUREMENTS[value.key].unit}.`,
      })
    }
  })
export type InspectionMeasurement = z.infer<typeof inspectionMeasurement>

/** A finding's readings: at most one per key. An empty list means "not
 *  measured", which is what every finding recorded before FIX-008 reads as. */
export const inspectionMeasurements = z
  .array(inspectionMeasurement)
  .max(Object.keys(INSPECTION_MEASUREMENTS).length)
  .refine((list) => new Set(list.map((entry) => entry.key)).size === list.length, {
    message: 'Each reading may be given once.',
  })

export const inspectionMediaKind = z.enum(['photo', 'video'])
export type InspectionMediaKind = z.infer<typeof inspectionMediaKind>

export const inspectionMediaStage = z.enum(['before', 'after'])
export type InspectionMediaStage = z.infer<typeof inspectionMediaStage>

/** The inspection-media stage (`checkTransition('inspectionMediaStage', …)`).
 *
 *  Fixed at upload: a photo is a before or an after photo and stays one, and
 *  `inspectionMediaUpdate` carries no stage. Declared with no moves so the
 *  registry says so, rather than listing it as an undeclared lifecycle. */
export const INSPECTION_MEDIA_STAGE_TRANSITIONS: Readonly<
  Record<InspectionMediaStage, readonly InspectionMediaStage[]>
> = {
  before: [],
  after: [],
}

/** One overlay drawn on a photo or a frame of a video — an arrow, a box or a
 *  text label, positioned in the 0–1 fraction of the media's own width/height
 *  so it survives being displayed at any size. */
export const inspectionAnnotation = z.object({
  type: z.enum(['arrow', 'box', 'text']),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  /** End point for an arrow, or the box's opposite corner. Unused by `text`. */
  x2: z.number().min(0).max(1).optional(),
  y2: z.number().min(0).max(1).optional(),
  text: z.string().max(200).optional(),
  /** One of the two brand tones — annotations are drawn in the product's own
   *  palette, not an arbitrary attacker-supplied colour. */
  color: z.enum(['blue', 'orange']).default('orange'),
})
export type InspectionAnnotation = z.infer<typeof inspectionAnnotation>

/** Body of `POST /job-cards/:id/inspection-findings`. Not a generic
 *  collection create (see `inspectionFindingCreate` below) — this is the
 *  bespoke route technician's `jobcards:e` grant reaches, because the matrix
 *  gives technician view-and-edit on job cards, never create. */
export const inspectionFindingCreateBody = z.object({
  category: nonEmpty.max(64),
  categoryAr: z.string().max(64).optional(),
  item: nonEmpty.max(120),
  itemAr: z.string().max(120).optional(),
  severity: inspectionVerdict.default('ok'),
  internalNote: z.string().max(2000).optional(),
  customerNote: z.string().max(2000).optional(),
  estimateLineId: ulid.optional(),
  measurements: inspectionMeasurements.optional(),
})
export type InspectionFindingCreateBody = z.infer<typeof inspectionFindingCreateBody>

/** The finding a check-in's arrival walkaround is recorded as. One spelling,
 *  because three things turn on it: the screen that records it, the check-in
 *  policy that counts it, and the rule below. */
export const ARRIVAL_WALKAROUND = {
  category: 'Walkaround',
  categoryAr: 'الفحص الخارجي',
  item: 'Exterior condition at check-in',
  itemAr: 'الحالة الخارجية عند الاستلام',
} as const

export function isArrivalWalkaround(finding: { category: unknown; item: unknown }): boolean {
  return finding.category === ARRIVAL_WALKAROUND.category && finding.item === ARRIVAL_WALKAROUND.item
}

/** The finding a technician's photos of the work are recorded as: one per card,
 *  so they go through the one route that takes a file's bytes. It reports
 *  nothing wrong, so it is never part of the findings a customer decides on. */
export const REPAIR_PHOTOS = {
  category: 'Repair',
  categoryAr: 'الإصلاح',
  item: 'Photos of the work',
  itemAr: 'صور العمل',
} as const

export function isRepairPhotos(finding: { category: unknown; item: unknown }): boolean {
  return finding.category === REPAIR_PHOTOS.category && finding.item === REPAIR_PHOTOS.item
}

/** Whether a new finding is the arrival walkaround and nothing more: no
 *  verdict, note, price link or reading. It is all that someone who may take a
 *  vehicle in (`jobcards:c`) but not edit the work (`jobcards:e`) may record,
 *  and only while the card is at check-in. */
export function isPlainArrivalWalkaround(input: InspectionFindingCreateBody): boolean {
  return (
    isArrivalWalkaround(input) &&
    (input.categoryAr === undefined || input.categoryAr === ARRIVAL_WALKAROUND.categoryAr) &&
    (input.itemAr === undefined || input.itemAr === ARRIVAL_WALKAROUND.itemAr) &&
    input.severity === 'ok' &&
    input.internalNote === undefined &&
    input.customerNote === undefined &&
    input.estimateLineId === undefined &&
    (input.measurements ?? []).length === 0
  )
}

/** What stops a finding from being "not applicable", as the field at fault, or
 *  `null` when nothing does. A point that does not apply was not measured, is
 *  not priced and is not put to the customer; the CHECK in
 *  `server/drizzle/0202_inspection_finding_not_applicable.sql` holds the same
 *  three facts for every writer. */
export function notApplicableConflict(finding: {
  severity: unknown
  measurements?: unknown
  estimateLineId?: unknown
  reviewStatus?: unknown
}): 'measurements' | 'estimateLineId' | 'reviewStatus' | null {
  if (finding.severity !== 'na') return null
  if (Array.isArray(finding.measurements) && finding.measurements.length > 0) return 'measurements'
  if (finding.estimateLineId) return 'estimateLineId'
  if (finding.reviewStatus !== undefined && finding.reviewStatus !== 'recorded') return 'reviewStatus'
  return null
}

/** What the generic collection router accepts on `PATCH` — everything about a
 *  finding may be revised as the inspection continues (a technician upgrades
 *  "monitor" to "attention" after a second look, or links it to the estimate
 *  line once one exists) except which job card it belongs to. */
export const inspectionFindingUpdate = z.object({
  severity: inspectionVerdict.optional(),
  internalNote: z.string().max(2000).nullable().optional(),
  customerNote: z.string().max(2000).nullable().optional(),
  estimateLineId: ulid.nullable().optional(),
  /** The whole list, replacing what was there; `[]` clears every reading. */
  measurements: inspectionMeasurements.optional(),
})
export type InspectionFindingUpdate = z.infer<typeof inspectionFindingUpdate>

/* No generic create — every row is born from the bespoke route above, which
 * derives `jobCardId` from the URL and `recordedBy` from the caller rather
 * than trusting either in a body. */
export const inspectionFindingCreate = z.never()

/** The findings review flow (GL-06): photo finding → supervisor → service
 *  advisor → customer. Every finding is born `recorded`; each later state is
 *  entered by exactly one action route (`server/src/routes/inspection.ts`),
 *  never by the generic PATCH, and each stamps its own actor and time.
 *
 *  - `check_requested` — the technician attached photo evidence and asked a
 *    supervisor whether the customer should hear about it.
 *  - `supervisor_approved` / `supervisor_declined` — worth telling, or not
 *    (with a note saying why). A declined finding stays shop-internal.
 *  - `advisor_released` — the advisor rewrote the customer wording, set the
 *    price and put it on an estimate line. Only from here can a customer see
 *    the finding at all (RLS, `drizzle/0131_inspection_finding_review.sql`).
 *  - `customer_approved` / `customer_declined` — settled by the estimate's own
 *    approval paths; a decline also lands in `declined_jobs`. */
export const inspectionFindingReviewStatus = z.enum([
  'recorded',
  'check_requested',
  'supervisor_approved',
  'supervisor_declined',
  'advisor_released',
  'customer_approved',
  'customer_declined',
])
export type InspectionFindingReviewStatus = z.infer<typeof inspectionFindingReviewStatus>

/** One step at a time: no state reaches the customer without passing the
 *  supervisor and the advisor, and the three terminal states have no way out. */
export const INSPECTION_FINDING_REVIEW_TRANSITIONS: Readonly<
  Record<InspectionFindingReviewStatus, readonly InspectionFindingReviewStatus[]>
> = {
  recorded: ['check_requested'],
  check_requested: ['supervisor_approved', 'supervisor_declined'],
  supervisor_approved: ['advisor_released'],
  supervisor_declined: [],
  /* Taking its line off the estimate before the customer answers also puts a
   * released finding back to `supervisor_approved`. That is not listed: it is
   * the server undoing the release, never a step a person can ask for. */
  advisor_released: ['customer_approved', 'customer_declined'],
  customer_approved: [],
  customer_declined: [],
}

/** The states a customer may see — the RLS predicate and the public estimate
 *  page both read this list. */
export const CUSTOMER_VISIBLE_REVIEW_STATUSES: readonly InspectionFindingReviewStatus[] = [
  'advisor_released',
  'customer_approved',
  'customer_declined',
]

/** Where a customer's answer on a finding came from. */
export const inspectionFindingDecisionSource = z.enum(['approval_link', 'portal', 'staff'])
export type InspectionFindingDecisionSource = z.infer<typeof inspectionFindingDecisionSource>

/** `POST /inspection-findings/:id/request-check` — no body fields beyond an
 *  optional note to the supervisor, which is shop-internal. */
export const inspectionFindingRequestCheckBody = z.object({
  note: z.string().trim().max(2000).optional(),
})
export type InspectionFindingRequestCheckBody = z.infer<typeof inspectionFindingRequestCheckBody>

/** `POST /inspection-findings/:id/supervisor-decision`. "Not worth telling"
 *  must say why — the note is the record of the judgement. */
export const inspectionFindingSupervisorDecisionBody = z
  .object({
    decision: z.enum(['approve', 'decline']),
    note: z.string().trim().max(2000).optional(),
  })
  .refine((v) => v.decision === 'approve' || (v.note !== undefined && v.note.length > 0), {
    message: 'Say why the customer should not be told.',
    path: ['note'],
  })
export type InspectionFindingSupervisorDecisionBody = z.infer<typeof inspectionFindingSupervisorDecisionBody>

/** `POST /inspection-findings/:id/advisor-release` — the advisor's wording and
 *  price, and the estimate the finding is priced onto. The route appends one
 *  line (`qty` 1 at `priceHalalas`) to that estimate, so the customer answers
 *  it through the estimate's existing approval paths. */
export const inspectionFindingAdvisorReleaseBody = z.object({
  estimateId: ulid,
  customerNote: z.string().trim().min(1).max(2000),
  lineDescription: z.string().trim().min(1).max(300),
  lineDescriptionAr: z.string().trim().max(300).optional(),
  lineKind: z.enum(['part', 'labour']).default('labour'),
  priceHalalas: halalas,
})
export type InspectionFindingAdvisorReleaseBody = z.infer<typeof inspectionFindingAdvisorReleaseBody>

export const inspectionFindingRow = appRow({
  jobCardId: ulid,
  category: nonEmpty,
  categoryAr: z.string().nullable(),
  item: nonEmpty,
  itemAr: z.string().nullable(),
  severity: inspectionVerdict,
  internalNote: z.string().nullable(),
  customerNote: z.string().nullable(),
  estimateLineId: ulid.nullable(),
  recordedBy: ulid.nullable(),
  reviewStatus: inspectionFindingReviewStatus,
  checkRequestedBy: ulid.nullable(),
  checkRequestedAt: z.string().nullable(),
  checkRequestNote: z.string().nullable(),
  supervisorDecidedBy: ulid.nullable(),
  supervisorDecidedAt: z.string().nullable(),
  supervisorNote: z.string().nullable(),
  advisorReleasedBy: ulid.nullable(),
  advisorReleasedAt: z.string().nullable(),
  customerPriceHalalas: halalas.nullable(),
  customerDecidedBy: ulid.nullable(),
  customerDecidedAt: z.string().nullable(),
  customerDecisionSource: inspectionFindingDecisionSource.nullable(),
  /* Read looser than written: a bound retuned later must not make a reading
   * already stored unparseable. */
  measurements: z.array(z.object({ key: inspectionMeasurementKey, hundredths: z.number().int() })),
})
export type InspectionFindingRow = z.infer<typeof inspectionFindingRow>

/** What the generic collection accepts on `PATCH /inspection-media/:id` — the
 *  annotation overlay only. Everything else about a media row (the file, its
 *  kind, which finding it evidences) is fixed at upload time. */
export const inspectionMediaUpdate = z.object({
  annotations: z.array(inspectionAnnotation).max(50).optional(),
})
export type InspectionMediaUpdate = z.infer<typeof inspectionMediaUpdate>

/* No generic create — every row is born from the multipart upload route,
 * which is the only place a file's bytes can arrive. */
export const inspectionMediaCreate = z.never()

export const inspectionMediaRow = appRow({
  findingId: ulid,
  jobCardId: ulid,
  kind: inspectionMediaKind,
  stage: inspectionMediaStage,
  mimeType: z.string(),
  sizeBytes: z.number().int().nonnegative(),
  annotations: z.array(inspectionAnnotation),
  uploadedBy: ulid.nullable(),
  /** `GET /inspection-media/:id/file` — never the storage path itself. */
  url: z.string(),
})
export type InspectionMediaRow = z.infer<typeof inspectionMediaRow>

/** The allowed upload shapes, checked against the multipart part's declared
 *  content type before a byte is written to disk. Anything else is refused —
 *  this is evidence storage for a vehicle inspection, not a general file
 *  drop. */
export const INSPECTION_MEDIA_MIME_TYPES: Readonly<Record<InspectionMediaKind, readonly string[]>> = {
  photo: ['image/jpeg', 'image/png', 'image/webp'],
  video: ['video/mp4', 'video/quicktime', 'video/webm'],
}

export const INSPECTION_MEDIA_MAX_BYTES: Readonly<Record<InspectionMediaKind, number>> = {
  photo: 15 * 1024 * 1024,
  video: 150 * 1024 * 1024,
}

/** `GET /jobs/:id/health-check-report` — the customer-facing read.
 *
 *  Deliberately a narrower shape than `inspectionFindingRow`: no
 *  `internalNote`, no `recordedBy`. The report is built by a hand-picked SQL
 *  select (`server/src/routes/inspection.ts`), not by redacting the internal
 *  row on the way out, so there is no code path on which the internal note
 *  is fetched into the same process as a customer's request at all. */
export const healthCheckFinding = z.object({
  id: ulid,
  category: nonEmpty,
  categoryAr: z.string().nullable(),
  item: nonEmpty,
  itemAr: z.string().nullable(),
  severity: inspectionSeverity,
  customerNote: z.string().nullable(),
  media: z.array(
    z.object({
      id: ulid,
      kind: inspectionMediaKind,
      stage: inspectionMediaStage,
      annotations: z.array(inspectionAnnotation),
      url: z.string(),
    }),
  ),
})
export type HealthCheckFinding = z.infer<typeof healthCheckFinding>

export const healthCheckReport = z.object({
  jobCardId: ulid,
  vehicle: z.string(),
  findings: z.array(healthCheckFinding),
})
export type HealthCheckReport = z.infer<typeof healthCheckReport>

/** `GET /inspection-findings/summary` — what a count of rows cannot say: how
 *  many distinct vehicles the live findings log covers. A point marked not
 *  applicable is not a finding and is in none of these. A finding belongs to a
 *  job card; a job card carries a `vehicle_id` (null for a walk-in recorded by
 *  label only, which then counts by its label). */
export const inspectionFindingsSummary = z.object({
  vehicles: z.number().int().nonnegative(),
  /** Exact counts for the tiles. The paged reads cap their totals
   *  (`COUNT_CEILING`), so subtracting two capped figures can report no
   *  failures on a log that has them; these are aggregates, uncapped. */
  total: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  unsafe: z.number().int().nonnegative(),
  awaitingReview: z.number().int().nonnegative(),
})
export type InspectionFindingsSummary = z.infer<typeof inspectionFindingsSummary>
