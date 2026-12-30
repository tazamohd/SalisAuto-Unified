/** Inspection (DVHC) rules: recording a finding and its media, the GL-06
 *  review gates (technician → supervisor → advisor → customer), pricing a
 *  released finding onto its estimate, the Vehicle Inspections tiles and the
 *  customer-facing health-check report.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `inspection.repository.ts`. The route has already checked the grant
 *  (`jobcards:e`, `jobcards:a`, `estimates:e` or `jobcards:v`) and parsed the
 *  request before any of this runs. The one grant settled here is the front
 *  desk's: `jobcards:c` alone covers the arrival walkaround and nothing else,
 *  which cannot be told without the card and the finding (`assertIntakeOnly`).
 */
import { ulid } from 'ulid'
import type { z } from 'zod'
import type {
  HealthCheckReport,
  InspectionAnnotation,
  InspectionFindingReviewStatus,
  InspectionFindingsSummary,
  InspectionMediaKind,
  InspectionMediaStage,
  InspectionSeverity,
  inspectionFindingAdvisorReleaseBody,
  inspectionFindingCreateBody,
  inspectionFindingRequestCheckBody,
  inspectionFindingSupervisorDecisionBody,
} from '@salis/contract'
import { estimateMayEdit, isArrivalWalkaround, isPlainArrivalWalkaround } from '@salis/contract'
import { computeInvoiceTotals } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, forbidden, notFound, ruleViolated } from '../../http/errors'
import { findOne } from '../../query'
import { collectionByKey } from '../../registry'
import { hasPermission, requireDifferentApprover } from '../../security/permissions'
import type { MediaStore } from '../../storage/media'
import { assertTransition } from '../../writers/writers'
import { isLiveLine } from '../estimates/estimates.repository'
import { ESTIMATE_SIGNED, FINDING_ON_LINE } from '../estimates/refusals'
import { assertCardNotCancelled, assertNotCancelled } from '../workshop/job-cancel.service'
import * as repo from './inspection.repository'
import { assertNotApplicableIsBare } from './not-applicable'
import type { EstimateRow, FindingRow } from './inspection.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

type FindingCreateBody = z.infer<typeof inspectionFindingCreateBody>
type RequestCheckBody = z.infer<typeof inspectionFindingRequestCheckBody>
type SupervisorDecisionBody = z.infer<typeof inspectionFindingSupervisorDecisionBody>
type AdvisorReleaseBody = z.infer<typeof inspectionFindingAdvisorReleaseBody>

function findingsDef() {
  const found = collectionByKey('inspectionFindings')
  if (!found) throw new Error('collection "inspectionFindings" is not registered')
  return found
}

function mediaDef() {
  const found = collectionByKey('inspectionMedia')
  if (!found) throw new Error('collection "inspectionMedia" is not registered')
  return found
}

function jobsDef() {
  const found = collectionByKey('jobs')
  if (!found) throw new Error('collection "jobs" is not registered')
  return found
}

/* ------------------------------------------------------- findings, media */

/** Someone who takes vehicles in but does not edit the work (`jobcards:c`
 *  without `e`, the front desk) may record how a vehicle arrived: the arrival
 *  walkaround and its photos, until check-in is completed. Called once the card
 *  has been read under their RLS, so a card they cannot see is still a 404. */
function assertIntakeOnly(principal: Principal, job: Record<string, unknown>, isWalkaround: boolean): void {
  if (hasPermission(principal, 'jobcards', 'e')) return
  if (isWalkaround && job.stage === 'checkin') return
  throw intakeOnly(principal)
}

const intakeOnly = (principal: Principal) =>
  forbidden(
    {
      en: 'Your role may only add arrival photos, while the job card is at check-in.',
      ar: 'لا يسمح دورك إلا بإضافة صور الوصول، وخلال مرحلة الاستقبال فقط.',
    },
    `The ${principal.role} role may only add arrival photos, while the job card is at check-in.`,
  )

/** The part of that rule an upload's own headers settle, so the route can
 *  refuse a video without first reading it. */
export function assertArrivalPhoto(
  principal: Principal,
  upload: { kind: InspectionMediaKind; stage: InspectionMediaStage },
): void {
  if (upload.kind !== 'photo' || upload.stage !== 'before') throw intakeOnly(principal)
}

/** Records a finding on a job card. Returns the raw row for the route to
 *  present. */
export async function createFinding(
  tx: Tx,
  principal: Principal,
  jobCardIdParam: string,
  input: FindingCreateBody,
  meta: AuditMeta = {},
): Promise<Record<string, unknown>> {
  /* Under the caller's own RLS: a job card not visible to them (wrong
   * tenant, wrong branch, or — for a technician — not assigned to them)
   * 404s here rather than at the insert's foreign key. */
  const job = await findOne(tx, jobsDef(), jobCardIdParam)
  assertIntakeOnly(principal, job, isPlainArrivalWalkaround(input))
  assertNotCancelled({ status: String(job.status) })
  assertNotApplicableIsBare(input)

  const row = await repo.insertFinding(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: principal.branchId,
    jobCardId: String(job.id),
    category: input.category,
    categoryAr: input.categoryAr ?? null,
    item: input.item,
    itemAr: input.itemAr ?? null,
    severity: input.severity,
    internalNote: input.internalNote ?? null,
    customerNote: input.customerNote ?? null,
    estimateLineId: input.estimateLineId ?? null,
    measurements: input.measurements ?? [],
    recordedBy: principal.userId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  } as never)
  if (!row) throw notFound('Inspection finding')

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'inspection_finding',
    entityId: String((row as { id: string }).id),
    after: row as Record<string, unknown>,
    ...meta,
  })
  return row as Record<string, unknown>
}

/** The uploaded file, already read and size-checked by the route. */
export interface MediaUpload {
  mimeType: string
  bytes: Buffer
  kind: InspectionMediaKind
  stage: InspectionMediaStage
}

/** Saves the bytes to the media store and records the row that points at
 *  them, on the finding's own job card. Returns the raw row. */
export async function addMedia(
  tx: Tx,
  principal: Principal,
  mediaStore: MediaStore,
  findingIdParam: string,
  upload: MediaUpload,
  meta: AuditMeta = {},
): Promise<Record<string, unknown>> {
  const finding = await findOne(tx, findingsDef(), findingIdParam)
  /* Before the bytes are kept: a refused upload must leave no file behind. */
  if (!hasPermission(principal, 'jobcards', 'e')) {
    const job = await findOne(tx, jobsDef(), String(finding.jobCardId))
    assertIntakeOnly(principal, job, isArrivalWalkaround({ category: finding.category, item: finding.item }))
    assertArrivalPhoto(principal, upload)
  }
  await assertCardNotCancelled(tx, String(finding.jobCardId))
  const { storageKey, sizeBytes } = await mediaStore.save({
    orgId: principal.orgId,
    mimeType: upload.mimeType,
    bytes: upload.bytes,
  })

  const row = await repo.insertMedia(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: principal.branchId,
    findingId: String(finding.id),
    jobCardId: String(finding.jobCardId),
    kind: upload.kind,
    stage: upload.stage,
    storageKey,
    mimeType: upload.mimeType,
    sizeBytes,
    annotations: [],
    uploadedBy: principal.userId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  } as never)
  if (!row) throw notFound('Inspection media')

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'inspection_media',
    entityId: String((row as { id: string }).id),
    after: row as Record<string, unknown>,
    ...meta,
  })
  return row as Record<string, unknown>
}

/** One media row, under the caller's RLS — a 404 when they cannot see it. */
export function findMedia(tx: Tx, id: string): Promise<Record<string, unknown>> {
  return findOne(tx, mediaDef(), id)
}

/* ------------------------------------------------ GL-06 review gates
 *
 * Photo finding → supervisor → service advisor → customer. Each use case below
 * moves `review_status` exactly one step, through the declared lifecycle,
 * and stamps that stage's actor and time. The generic PATCH carries no
 * `reviewStatus`, the CHECKs in `drizzle/0131` refuse a state whose earlier
 * stamps are missing, and RLS shows a customer only what an advisor
 * released — so there is no path round a gate. The customer's answer is
 * settled by the estimate's approval paths (`services/finding-review.ts`). */

/** The technician, with photo evidence attached, asks a supervisor whether
 *  the customer should hear about this finding. */
export async function requestCheck(
  tx: Tx,
  principal: Principal,
  id: string,
  body: RequestCheckBody,
  meta: AuditMeta = {},
): Promise<Record<string, unknown>> {
  const before = await lockFinding(tx, id)
  gate(before.reviewStatus, 'check_requested')
  if (before.severity === 'na') throw ruleViolated('A check marked not applicable has nothing to review.', 'severity')

  const photo = await repo.findLivePhotoOf(tx, before.id)
  if (!photo) throw ruleViolated('Attach at least one photo before asking for a check.', 'media')

  const after = await moveFinding(tx, before, {
    reviewStatus: 'check_requested',
    checkRequestedBy: principal.userId,
    checkRequestedAt: new Date(),
    checkRequestNote: body.note ?? null,
    updatedBy: principal.userId,
  })
  await auditMove(tx, principal, before, after, null, meta)
  return after
}

/** Worth telling the customer, or not (with the note saying why). The person
 *  who asked for the check cannot answer it — the same segregation of duties
 *  estimate approval applies. */
export async function supervisorDecision(
  tx: Tx,
  principal: Principal,
  id: string,
  body: SupervisorDecisionBody,
  meta: AuditMeta = {},
): Promise<Record<string, unknown>> {
  const target: InspectionFindingReviewStatus =
    body.decision === 'approve' ? 'supervisor_approved' : 'supervisor_declined'

  const before = await lockFinding(tx, id)
  gate(before.reviewStatus, target)
  requireDifferentApprover(principal, before.checkRequestedBy)

  const after = await moveFinding(tx, before, {
    reviewStatus: target,
    supervisorDecidedBy: principal.userId,
    supervisorDecidedAt: new Date(),
    supervisorNote: body.note ?? null,
    updatedBy: principal.userId,
  })
  await auditMove(tx, principal, before, after, body.note ?? null, meta)
  return after
}

/** The advisor's review: the customer wording, the price, and the estimate it
 *  goes on. Appends one line to that estimate (which bumps its version, so
 *  any approval link already sent goes stale and must be reissued for the new
 *  scope), recomputes the totals the way `PATCH /estimates/:id` does, links
 *  the finding to the line, and only then makes it visible to the customer. */
export async function advisorRelease(
  tx: Tx,
  principal: Principal,
  id: string,
  body: AdvisorReleaseBody,
  meta: AuditMeta = {},
): Promise<Record<string, unknown>> {
  /* The estimate first, then the finding: the order an estimate edit and the
   * customer's answer take them in, so none of them can wait on another in a
   * circle. */
  const found = await repo.lockEstimate(tx, body.estimateId)
  const before = await lockFinding(tx, id)
  gate(before.reviewStatus, 'advisor_released')
  /* Releasing appends a line, so one already on a line would be charged twice. */
  if (before.estimateLineId && (await isLiveLine(tx, before.estimateLineId))) {
    throw conflict(FINDING_ON_LINE.en, FINDING_ON_LINE)
  }

  const estimate = openEstimateFor(found, before.jobCardId)
  const { lineId, estimateAfter } = await appendFindingLine(tx, principal, estimate, body)

  const after = await moveFinding(tx, before, {
    reviewStatus: 'advisor_released',
    advisorReleasedBy: principal.userId,
    advisorReleasedAt: new Date(),
    customerNote: body.customerNote,
    customerPriceHalalas: body.priceHalalas,
    estimateLineId: lineId,
    updatedBy: principal.userId,
  })

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'estimate',
    entityId: estimate.id,
    before: { totalHalalas: estimate.totalHalalas, version: estimate.version },
    after: { totalHalalas: estimateAfter.totalHalalas, version: estimateAfter.version, addedLineId: lineId, findingId: before.id },
    ...meta,
  })
  await auditMove(tx, principal, before, after, null, meta)
  return after
}

/* ------------------------------------------------------------- reads */

/** The Vehicle Inspections tiles, as aggregates: the distinct number of
 *  vehicles with a live finding (a row count cannot give it), and exact
 *  totals the paged reads cannot, because they cap theirs at
 *  `COUNT_CEILING`. RLS on both tables bounds it to what the caller may see. */
export async function summary(tx: Tx, principal: Principal): Promise<InspectionFindingsSummary> {
  const row = await repo.findingsSummary(tx, principal.orgId)
  return {
    vehicles: row?.vehicles ?? 0,
    total: row?.total ?? 0,
    failed: row?.failed ?? 0,
    unsafe: row?.unsafe ?? 0,
    awaitingReview: row?.awaitingReview ?? 0,
  }
}

/** The customer-facing health-check report. Not a redaction of
 *  `inspectionFindingRow`: the repository's `select()` never names
 *  `internal_note` or `recorded_by`. RLS is what keeps the *rows* to the
 *  caller's own vehicle; staff read the identical shape when previewing what
 *  the customer sees. */
export async function healthCheckReport(tx: Tx, principal: Principal, id: string): Promise<HealthCheckReport> {
  const job = await findOne(tx, jobsDef(), id)
  const jobCardId = String(job.id)

  const findingRows = await repo.reportFindings(tx, jobCardId, principal.scope === 'self')
  const mediaRows = await repo.reportMedia(tx, jobCardId)

  const mediaByFinding = new Map<string, typeof mediaRows>()
  for (const m of mediaRows) {
    const list = mediaByFinding.get(m.findingId) ?? []
    list.push(m)
    mediaByFinding.set(m.findingId, list)
  }

  const report: HealthCheckReport = {
    jobCardId,
    vehicle: String(job.vehicleLabel ?? ''),
    findings: findingRows.map((f) => ({
      id: f.id,
      category: f.category,
      categoryAr: f.categoryAr ?? null,
      item: f.item,
      itemAr: f.itemAr ?? null,
      severity: f.severity as InspectionSeverity,
      customerNote: f.customerNote ?? null,
      media: (mediaByFinding.get(f.id) ?? []).map((m) => ({
        id: m.id,
        kind: m.kind as InspectionMediaKind,
        stage: m.stage as InspectionMediaStage,
        annotations: (m.annotations ?? []) as InspectionAnnotation[],
        /* Relative to the API root — see the identical comment in
         * `registry.ts`'s `inspectionMedia` collection. */
        url: `inspection-media/${m.id}/file`,
      })),
    })),
  }
  return report
}

/* ------------------------------------------------------ GL-06 helpers */

/** The finding, locked for the move, under the caller's own RLS — a finding
 *  on a job the caller cannot see is a 404, never a 403. */
async function lockFinding(tx: Tx, id: string): Promise<FindingRow> {
  const row = await repo.lockFinding(tx, id)
  if (!row) throw notFound('Inspection finding')
  await assertCardNotCancelled(tx, row.jobCardId)
  return row
}

/** A repeat of the step just taken is a 409 (it already happened — reload);
 *  any move the lifecycle does not declare, including one that skips a gate,
 *  is a 422 from the table. */
function gate(from: string, to: InspectionFindingReviewStatus): void {
  if (from === to) throw conflict('This finding is already at that stage.')
  assertTransition('inspectionFindingReview', from, to, { allowSame: false })
}

/** Writes the move, guarded on the status and version just read so a racing
 *  move on the same finding loses cleanly instead of overwriting. */
async function moveFinding(
  tx: Tx,
  before: FindingRow,
  values: Parameters<typeof repo.updateFindingGuarded>[2],
): Promise<Record<string, unknown>> {
  const after = await repo.updateFindingGuarded(tx, before, values)
  if (!after) throw conflict('This finding changed since you loaded it.')
  return after as Record<string, unknown>
}

/** The estimate a released finding is priced onto: it must belong to the
 *  finding's own job card and still take lines (`draft` or `sent`). */
function openEstimateFor(estimate: EstimateRow | undefined, jobCardId: string): EstimateRow {
  if (!estimate) throw notFound('Estimate')
  if (estimate.jobCardId !== jobCardId) {
    throw ruleViolated('The estimate belongs to a different job card than this finding.', 'estimateId')
  }
  if (estimate.status !== 'draft' && estimate.status !== 'sent') {
    throw ruleViolated(`A finding cannot be added to an estimate that is ${estimate.status}.`, 'estimateId')
  }
  if (!estimateMayEdit(estimate)) {
    throw conflict(ESTIMATE_SIGNED.en, ESTIMATE_SIGNED)
  }
  return estimate
}

/** Appends the advisor's line (qty 1 at the advisor's price) after the
 *  estimate's last line and recomputes the header from every live line, the
 *  way `PATCH /estimates/:id` does, keeping the discount. The version guard
 *  makes a concurrent estimate edit lose cleanly. */
async function appendFindingLine(
  tx: Tx,
  principal: Principal,
  estimate: EstimateRow,
  body: AdvisorReleaseBody,
): Promise<{ lineId: string; estimateAfter: EstimateRow }> {
  const lines = await repo.liveEstimateLines(tx, estimate.id)
  const lineId = ulid()
  await repo.insertEstimateLine(tx, {
    id: lineId,
    orgId: estimate.orgId,
    branchId: estimate.branchId,
    estimateId: estimate.id,
    description: body.lineDescription,
    descriptionAr: body.lineDescriptionAr ?? null,
    kind: body.lineKind,
    qty: 1,
    unitPriceHalalas: body.priceHalalas,
    sort: lines.reduce((max, l) => Math.max(max, l.sort), -1) + 1,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  const totals = computeInvoiceTotals(
    [...lines, { qty: 1, unitPriceHalalas: body.priceHalalas }].map((l) => ({ qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })),
    estimate.discountHalalas,
  )
  const estimateAfter = await repo.updateEstimateGuarded(tx, estimate, { ...totals, updatedBy: principal.userId })
  if (!estimateAfter) throw conflict('This estimate changed since you loaded it.')
  return { lineId, estimateAfter }
}

async function auditMove(
  tx: Tx,
  principal: Principal,
  before: FindingRow,
  after: Record<string, unknown>,
  reason: string | null = null,
  meta: AuditMeta = {},
): Promise<void> {
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'inspection_finding',
    entityId: before.id,
    before: { reviewStatus: before.reviewStatus },
    after: { reviewStatus: after.reviewStatus },
    reason,
    ...meta,
  })
}
