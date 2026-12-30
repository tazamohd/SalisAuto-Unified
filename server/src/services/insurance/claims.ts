/** The insurance payer flow (C6, HANDOFF §6): the claim on a job card (I1),
 *  the insurer assessor's review and decision (I2), the settlement board and
 *  remittances (I3), and the policyholder's tracker (I4).
 *
 *  The insurer portal is bound by `app_payer_partner()`, read under the
 *  assessor's own context; every read after it is filtered to that insurer,
 *  so another insurer's claim answers 404. Garage staff never decide. */
import { and, asc, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import type {
  BillingPaymentCreate,
  CustomerClaimTracker,
  EstimateVersion,
  InsuranceActivity,
  InsuranceClaimHeader,
  InsuranceClaimLine,
  InsuranceClaimSubmit,
  InsuranceJobClaimUpsert,
  InsuranceJobClaimView,
  InsuranceSettlementView,
  InsurerDecision,
  InsurerDecisionResult,
  InsurerQueueFilter,
  InsurerQueueItem,
  InsurerReviewState,
  InsurerReviewView,
  InsurerTotals,
  LineType,
  RemittanceCreate,
  RemittanceView,
} from '@salis/contract'
import { INSURANCE_CUSTOMER_STEPS, INSURANCE_FLOW_MESSAGES, type ErrorCode } from '@salis/contract'
import {
  billableLineInputs,
  billingStatusOf,
  claimStageOf,
  coverageSplitOf,
  customerStepsOf,
  deductibleInvoiceTotalsOf,
  deductibleIsInvoiceable,
  insuranceRepairChecks,
  insuranceSlaOf,
  insurerTotalsOf,
  linesWithoutPhoto,
  missingPhotoSuggestionOf,
  settlementKpisOf,
  settlementStatusOf,
  type ClaimProgressFacts,
} from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import {
  branches,
  estimateVersions,
  gatePasses,
  inspectionMedia,
  insuranceClaimDecisions,
  insuranceClaims,
  insuranceRemittances,
  insuranceRepairAuthorizations,
  invoices,
  jobCards,
  partners,
  paymentAllocations,
  payments,
  shortPays,
  users,
  vehicles,
} from '../../db/schema'
import { nextDocumentCode } from '../../db/document-sequences'
import type { Principal, Tx } from '../../db/tenant'
import { ApiError, notFound } from '../../http/errors'
import type { RequestMeta } from '../../http/context'
import { accidentReportSource } from '../../gov/ports/najm-report'
import { GovAccessNotConfigured } from '../../gov/ports/document-verifier'
import { paymentRail, type PaymentRailId } from '../../gov/ports/payment-rails'
import { allocatePayment, paymentView, recordPartnerPayment } from '../billing'
import { asSystem, iso, payerVisibleInvoice, refusal, today } from '../fleet/common'
import { assertPayerMayChange } from '../jobcore/payer'
import { decideLines, loadVersion, sendVersion } from '../jobcore/versions'
import { claimOfJob, type ClaimRow } from './strategy'

type Meta = Partial<RequestMeta>
type JobRow = typeof jobCards.$inferSelect
type Key = keyof typeof INSURANCE_FLOW_MESSAGES

export function insuranceError(code: ErrorCode, key: Key, field?: string): ApiError {
  const m = INSURANCE_FLOW_MESSAGES[key] as { en: string; ar: string }
  return new ApiError(code, m.en, { field, messages: { en: m.en, ar: m.ar } })
}

/* ── the insurer binding ── */

/** The insurer partner the signed-in assessor decides for (0237). Staff, and
 *  an assessor with no binding, are refused. */
export async function callerInsurer(tx: Tx, principal: Principal): Promise<string> {
  if (principal.role !== 'insurer_assessor') {
    throw insuranceError('forbidden', 'staffCannotDecide')
  }
  const [own] = (await tx.execute(sql`select app_payer_partner() as partner_id`)) as unknown as Array<{ partner_id: string | null }>
  const partnerId = own?.partner_id ?? null
  if (!partnerId) {
    throw refusal('forbidden', 'This assessor account is not linked to an insurer.', 'حساب المقيّم هذا غير مرتبط بشركة تأمين.')
  }
  return partnerId
}

/* ── shared reads ── */

async function loadJob(tx: Tx, jobRef: string, forUpdate = false): Promise<JobRow> {
  const q = tx
    .select()
    .from(jobCards)
    .where(and(isNull(jobCards.deletedAt), sql`(${jobCards.id} = ${jobRef} or ${jobCards.code} = ${jobRef})`))
    .limit(1)
  const [job] = forUpdate ? await q.for('update') : await q
  if (!job) throw notFound('Job card')
  return job
}

function assertInsuranceJob(job: JobRow): void {
  if (job.payerType !== 'insurance') {
    throw refusal(
      'rule_violated',
      `Job card ${job.code} is not paid by an insurer; set its payer to insurance first.`,
      `بطاقة العمل ${job.code} لا تدفعها شركة تأمين؛ اجعل الدافع التأمين أولًا.`,
      'payerType',
    )
  }
}

/** The job's current version: the newest one not superseded. */
async function currentVersionOf(tx: Tx, jobCardId: string): Promise<EstimateVersion | null> {
  const [row] = await tx
    .select({ id: estimateVersions.id })
    .from(estimateVersions)
    .where(and(eq(estimateVersions.jobCardId, jobCardId), isNull(estimateVersions.deletedAt), ne(estimateVersions.status, 'superseded')))
    .orderBy(desc(estimateVersions.versionNo))
    .limit(1)
  return row ? loadVersion(tx, row.id) : null
}

async function partnerName(tx: Tx, id: string | null): Promise<string> {
  if (!id) return ''
  const [p] = await tx.select({ name: partners.name }).from(partners).where(eq(partners.id, id)).limit(1)
  return p?.name ?? ''
}

async function authorizationCode(tx: Tx, id: string | null): Promise<string | null> {
  if (!id) return null
  const [a] = await tx
    .select({ n: insuranceRepairAuthorizations.authorizationNumber })
    .from(insuranceRepairAuthorizations)
    .where(eq(insuranceRepairAuthorizations.id, id))
    .limit(1)
  return a?.n ?? null
}

async function header(tx: Tx, claim: ClaimRow, job: JobRow): Promise<InsuranceClaimHeader> {
  return {
    claimId: claim.id,
    code: claim.claimNumber,
    jobCardId: job.id,
    jobCode: job.code,
    insurerPartnerId: claim.payerPartnerId as string,
    insurerName: await partnerName(tx, claim.payerPartnerId),
    policyNumber: claim.policyNumber,
    najmNumber: claim.najmNumber ?? '',
    liabilityPct: claim.liabilityPct ?? 0,
    coverageType: (claim.coverageType ?? 'comprehensive') as InsuranceClaimHeader['coverageType'],
    accidentDate: String(claim.incidentDate),
    deductibleHalalas: claim.customerContributionHalalas,
    authorizationCode: await authorizationCode(tx, claim.authorizationId),
    conditions: claim.conditions ?? null,
  }
}

/** The card's damage photos (inspection evidence, photos only), oldest first.
 *  Read-only references to media already stored; estimate lines carry no link
 *  to a finding, so the card's evidence is listed on each claim line. */
async function damagePhotoIds(tx: Tx, jobCardId: string): Promise<string[]> {
  const rows = await tx
    .select({ id: inspectionMedia.id })
    .from(inspectionMedia)
    .where(and(eq(inspectionMedia.jobCardId, jobCardId), eq(inspectionMedia.kind, 'photo'), isNull(inspectionMedia.deletedAt)))
    .orderBy(asc(inspectionMedia.createdAt))
  return rows.map((r) => r.id)
}

function claimLines(version: EstimateVersion | null, photoMediaIds: string[] = []): InsuranceClaimLine[] {
  if (!version) return []
  return version.lines
    .filter((l) => !l.rework)
    .map((l) => ({
      lineId: l.id,
      description: l.description,
      descriptionAr: l.descriptionAr,
      type: l.type as LineType,
      qty: l.qty,
      unitHalalas: l.unitHalalas,
      totalHalalas: l.totalHalalas,
      photoCount: l.photoCount,
      photoMediaIds,
      decision: l.decision,
      approvedHalalas: l.approvedHalalas,
      reason: l.reason,
    }))
}

const EMPTY_TOTALS = {
  requested: { subtotalHalalas: 0, vatHalalas: 0, totalHalalas: 0 },
  approved: { subtotalHalalas: 0, vatHalalas: 0, totalHalalas: 0 },
}

async function activityOf(tx: Tx, claim: ClaimRow): Promise<InsuranceActivity[]> {
  const out: InsuranceActivity[] = []
  if (claim.submittedAt) {
    out.push({ at: iso(claim.submittedAt) as string, actorName: null, action: 'Submitted to the insurer', actionAr: 'أُرسلت إلى شركة التأمين', note: claim.noteToAssessor ?? null })
  }
  const decisions = await tx
    .select({ d: insuranceClaimDecisions, name: users.name })
    .from(insuranceClaimDecisions)
    .leftJoin(users, eq(users.id, insuranceClaimDecisions.decidedBy))
    .where(and(eq(insuranceClaimDecisions.claimId, claim.id), isNull(insuranceClaimDecisions.deletedAt)))
    .orderBy(asc(insuranceClaimDecisions.createdAt))
  const words: Record<string, [string, string]> = {
    approve: ['Approved by the insurer', 'وافقت شركة التأمين'],
    reject: ['Rejected by the insurer', 'رفضت شركة التأمين'],
    request_surveyor: ['Surveyor requested', 'طُلب معاين'],
  }
  for (const { d, name } of decisions) {
    const [en, ar] = words[d.action] ?? [d.action, d.action]
    out.push({ at: iso(d.createdAt) as string, actorName: name ?? null, action: en, actionAr: ar, note: d.reason ?? d.conditions ?? null })
  }
  return out
}

async function progressOf(tx: Tx, claim: ClaimRow | null, job: JobRow, hasLines: boolean): Promise<ClaimProgressFacts & { checkedIn: boolean; collected: boolean }> {
  const issued = await tx
    .select()
    .from(invoices)
    .where(and(eq(invoices.jobCardId, job.id), isNull(invoices.deletedAt), sql`${invoices.status} <> 'cancelled'`))
  const insurerInvoices = claim?.payerPartnerId ? issued.filter((i) => i.issuedAt && i.customerId !== job.customerId) : []
  const [used] = await tx
    .select({ id: gatePasses.id })
    .from(gatePasses)
    .where(and(eq(gatePasses.jobCardId, job.id), eq(gatePasses.status, 'used'), isNull(gatePasses.deletedAt)))
    .limit(1)
  const stage = job.stage
  const deductiblePaid = Boolean(claim && (claim.customerContributionHalalas === 0 || claim.deductiblePaidAt))
  return {
    claimEntered: Boolean(claim),
    hasLines,
    submitted: Boolean(claim?.submittedAt),
    authorized: Boolean(claim?.authorizationId),
    deductiblePaid,
    repairStarted: ['repair', 'qc', 'delivery', 'invoiced', 'closed'].includes(stage),
    qcPassed: ['delivery', 'invoiced', 'closed'].includes(stage),
    released: Boolean(used),
    invoiced: issued.some((i) => i.issuedAt),
    settled: insurerInvoices.length > 0 && insurerInvoices.every((i) => i.totalHalalas - i.paidHalalas - i.creditAppliedHalalas <= 0),
    checkedIn: true,
    collected: Boolean(used),
  }
}

/* ── I1: the claim on the job card ── */

export async function jobClaimView(tx: Tx, jobRef: string): Promise<InsuranceJobClaimView> {
  const job = await loadJob(tx, jobRef)
  const claim = await claimOfJob(tx, job.id)
  const version = await currentVersionOf(tx, job.id)
  const lines = claimLines(version, await damagePhotoIds(tx, job.id))
  const [vehicle] = job.vehicleId
    ? await tx.select({ plate: vehicles.plate, vin: vehicles.vin }).from(vehicles).where(eq(vehicles.id, job.vehicleId)).limit(1)
    : []
  const totals = version?.totals ?? EMPTY_TOTALS
  const deductible = claim?.customerContributionHalalas ?? 0
  const progress = await progressOf(tx, claim, job, lines.length > 0)
  const photoFacts = lines.map((l) => ({ lineId: l.lineId, photoCount: l.photoCount }))
  const reviewing = claim?.reviewState === 'awaiting_review' || claim?.reviewState === 'awaiting_surveyor'
  return {
    claim: claim ? await header(tx, claim, job) : null,
    stage: claimStageOf(progress),
    vehicle: { label: job.vehicleLabel, plate: vehicle?.plate ?? '', vin: vehicle?.vin ?? null, odometerKm: job.odometerKm ?? null },
    customerName: job.customerName,
    versionId: version?.id ?? null,
    supplementary: version?.supplementary ?? false,
    lines,
    totals,
    coverage: coverageSplitOf(totals.requested.totalHalalas, deductible),
    sla: insuranceSlaOf(reviewing ? iso(claim?.submittedAt) : null),
    suggestion: missingPhotoSuggestionOf(photoFacts),
    photoCount: lines.reduce((s, l) => s + l.photoCount, 0),
    activity: claim ? await activityOf(tx, claim) : [],
    noteToAssessor: claim?.noteToAssessor ?? null,
    repairChecks: insuranceRepairChecks({
      authorized: Boolean(claim?.authorizationId),
      deductibleHalalas: deductible,
      deductiblePaid: Boolean(claim?.deductiblePaidAt),
    }),
    canSubmit: Boolean(claim) && !reviewing && version !== null && lines.length > 0 && (version.status === 'draft' || version.status === 'sent'),
  }
}

export async function upsertClaim(tx: Tx, principal: Principal, jobRef: string, body: InsuranceJobClaimUpsert, meta: Meta): Promise<InsuranceJobClaimView> {
  const job = await loadJob(tx, jobRef, true)
  assertInsuranceJob(job)
  const existing = await claimOfJob(tx, job.id, true)
  if (existing?.submittedAt) throw insuranceError('conflict', 'claimLocked', 'claim')
  if (!deductibleIsInvoiceable(body.deductibleHalalas)) throw insuranceError('rule_violated', 'deductibleNotInvoiceable', 'deductibleHalalas')
  const [insurer] = await tx.select({ id: partners.id }).from(partners).where(and(eq(partners.id, body.insurerPartnerId), isNull(partners.deletedAt))).limit(1)
  if (!insurer) throw notFound('Insurer')
  if (job.payerPartnerId !== body.insurerPartnerId) await assertPayerMayChange(tx, job.id)
  const facts = {
    payerPartnerId: body.insurerPartnerId,
    policyNumber: body.policyNumber,
    najmNumber: body.najmNumber,
    liabilityPct: body.liabilityPct,
    coverageType: body.coverageType,
    incidentDate: body.accidentDate,
    customerContributionHalalas: body.deductibleHalalas,
    noteToAssessor: body.noteToAssessor ?? existing?.noteToAssessor ?? null,
    reportReference: body.najmNumber,
    reportSource: 'najm',
    updatedBy: principal.userId,
  }
  if (existing) {
    await tx.update(insuranceClaims).set(facts).where(eq(insuranceClaims.id, existing.id))
    await writeAudit(tx, { actor: principal, action: 'update', entity: 'insurance_claim', entityId: existing.id, before: existing, after: facts, ...meta })
  } else {
    const id = ulid()
    const [row] = await tx
      .insert(insuranceClaims)
      .values({
        id,
        orgId: principal.orgId,
        branchId: job.branchId,
        claimNumber: await nextDocumentCode(tx, 'CLM', { yearly: true }),
        jobCardId: job.id,
        vehicleId: job.vehicleId,
        vehicleLabel: job.vehicleLabel,
        description: `Insurance repair, job card ${job.code}`,
        status: 'submitted',
        reviewState: 'draft',
        createdBy: principal.userId,
        ...facts,
      })
      .returning()
    await writeAudit(tx, { actor: principal, action: 'create', entity: 'insurance_claim', entityId: id, after: row, ...meta })
  }
  if (job.payerPartnerId !== body.insurerPartnerId) {
    await tx.update(jobCards).set({ payerPartnerId: body.insurerPartnerId, updatedBy: principal.userId }).where(eq(jobCards.id, job.id))
  }
  return jobClaimView(tx, job.id)
}

export async function submitClaim(tx: Tx, principal: Principal, jobRef: string, body: InsuranceClaimSubmit, meta: Meta): Promise<InsuranceJobClaimView> {
  const job = await loadJob(tx, jobRef, true)
  assertInsuranceJob(job)
  const claim = await claimOfJob(tx, job.id, true)
  if (!claim || !claim.payerPartnerId || !claim.najmNumber) throw insuranceError('rule_violated', 'claimMissing', 'claim')
  if (claim.reviewState === 'awaiting_review' || claim.reviewState === 'awaiting_surveyor') throw insuranceError('conflict', 'claimLocked', 'claim')
  let version = await currentVersionOf(tx, job.id)
  if (!version || version.lines.filter((l) => !l.rework).length === 0) throw insuranceError('rule_violated', 'claimMissing', 'lines')
  if (version.status !== 'draft' && version.status !== 'sent') throw insuranceError('conflict', 'notAwaitingReview', 'versionId')
  const assessors = await asSystem(tx, principal, () =>
    tx
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.payerPartnerId, claim.payerPartnerId as string), eq(users.role, 'insurer_assessor'), isNull(users.deletedAt)))
      .limit(1),
  )
  if (assessors.length === 0) throw insuranceError('conflict', 'noInsurerAccount', 'insurerPartnerId')
  if (version.status === 'draft') version = await sendVersion(tx, principal, version.id, meta)
  const after = {
    submittedAt: sql`now()`,
    submittedBy: principal.userId,
    reviewState: 'awaiting_review',
    reviewVersionId: version.id,
    amountClaimedHalalas: version.totals.requested.totalHalalas,
    noteToAssessor: body.noteToAssessor ?? claim.noteToAssessor ?? null,
    status: 'under_review',
    updatedBy: principal.userId,
  }
  await tx.update(insuranceClaims).set(after).where(eq(insuranceClaims.id, claim.id))
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'insurance_claim',
    entityId: claim.id,
    before: { reviewState: claim.reviewState },
    after: { kind: 'insurance_claim_submitted', versionId: version.id, supplementary: version.supplementary },
    ...meta,
  })
  return jobClaimView(tx, job.id)
}

/** The deductible taken at the desk (cash, card terminal, transfer), so repair
 *  can start. Recorded as a billing payment from the policyholder; the B2C
 *  deductible invoice raised at release is paid from it by allocation. */
export async function recordDeductiblePayment(
  tx: Tx,
  principal: Principal,
  jobRef: string,
  body: Pick<BillingPaymentCreate, 'method' | 'paidOn' | 'reference' | 'note'>,
  meta: Meta,
): Promise<InsuranceJobClaimView> {
  const job = await loadJob(tx, jobRef, true)
  assertInsuranceJob(job)
  const claim = await claimOfJob(tx, job.id, true)
  if (!claim) throw insuranceError('rule_violated', 'claimMissing', 'claim')
  if (claim.deductiblePaidAt || claim.customerContributionHalalas === 0) throw insuranceError('conflict', 'deductibleAlreadyPaid', 'claim')
  const [partner] = job.customerId
    ? await tx.select({ id: partners.id }).from(partners).where(and(eq(partners.customerId, job.customerId), isNull(partners.deletedAt))).limit(1)
    : []
  if (!partner) throw notFound('Customer')
  const paymentId = await recordPartnerPayment(
    tx,
    principal,
    { partnerId: partner.id, amountHalalas: claim.customerContributionHalalas, method: body.method, paidOn: body.paidOn, reference: body.reference, note: body.note ?? `Deductible, claim ${claim.claimNumber}` },
    meta,
  )
  await tx
    .update(insuranceClaims)
    .set({ deductiblePaidAt: sql`now()`, deductiblePaymentId: paymentId, updatedBy: principal.userId })
    .where(eq(insuranceClaims.id, claim.id))
  await writeAudit(tx, { actor: principal, action: 'pay', entity: 'insurance_claim', entityId: claim.id, after: { kind: 'deductible_paid', paymentId }, ...meta })
  return jobClaimView(tx, job.id)
}

/** Pays the policyholder's B2C deductible invoice from the deductible the
 *  desk took earlier, through billing's allocation (append-only). Billing only
 *  allocates to an issued invoice ZATCA has cleared or reported, so this runs
 *  when that happens; before it, or with nothing left on the payment, it does
 *  nothing. Safe to call more than once. */
export async function allocateDeductiblePayment(tx: Tx, principal: Principal, jobCardId: string, meta: Meta): Promise<boolean> {
  const [claim] = await tx
    .select()
    .from(insuranceClaims)
    .where(and(eq(insuranceClaims.jobCardId, jobCardId), isNull(insuranceClaims.deletedAt), sql`${insuranceClaims.deductiblePaymentId} is not null`))
    .limit(1)
  if (!claim?.deductiblePaymentId) return false
  const [job] = await tx.select({ customerId: jobCards.customerId }).from(jobCards).where(eq(jobCards.id, jobCardId)).limit(1)
  if (!job?.customerId) return false
  const [invoice] = await tx
    .select()
    .from(invoices)
    .where(
      and(
        eq(invoices.jobCardId, jobCardId),
        eq(invoices.customerId, job.customerId),
        isNull(invoices.deletedAt),
        inArray(invoices.status, ['unpaid', 'partial', 'overdue']),
        payerVisibleInvoice(),
      ),
    )
    .limit(1)
  if (!invoice) return false
  const [payment] = await tx.select({ id: payments.id, amountHalalas: payments.amountHalalas }).from(payments).where(eq(payments.id, claim.deductiblePaymentId)).limit(1)
  if (!payment) return false
  const [used] = await tx
    .select({ s: sql<string>`coalesce(sum(${paymentAllocations.amountHalalas}), 0)` })
    .from(paymentAllocations)
    .where(and(eq(paymentAllocations.paymentId, payment.id), isNull(paymentAllocations.deletedAt)))
  const amount = Math.min(payment.amountHalalas - Number(used?.s ?? 0), invoice.totalHalalas - invoice.paidHalalas - invoice.creditAppliedHalalas)
  if (amount <= 0) return false
  await allocatePayment(tx, principal, payment.id, { mode: 'explicit', allocations: [{ invoiceId: invoice.id, amountHalalas: amount }] }, meta)
  return true
}

/* ── I2: the insurer's queue, review and decision ── */

async function claimOfInsurer(tx: Tx, insurerPartnerId: string, claimId: string, forUpdate = false): Promise<{ claim: ClaimRow; job: JobRow }> {
  const q = tx
    .select()
    .from(insuranceClaims)
    .where(and(eq(insuranceClaims.id, claimId), eq(insuranceClaims.payerPartnerId, insurerPartnerId), isNull(insuranceClaims.deletedAt)))
    .limit(1)
  const [claim] = forUpdate ? await q.for('update') : await q
  /* Another insurer's claim, an unsubmitted one or none at all: the same 404. */
  if (!claim || !claim.submittedAt || !claim.jobCardId) throw insuranceError('not_found', 'notYourInsurer', 'claimId')
  return { claim, job: await loadJob(tx, claim.jobCardId) }
}

function totalsOf(version: EstimateVersion | null, deductible: number): InsurerTotals {
  const approved = version
    ? billableLineInputs(version.lines.map((l) => ({ ...l, unitHalalas: l.unitHalalas }))).map((b) => b.input)
    : []
  return insurerTotalsOf({ requestedTotalHalalas: version?.totals.requested.totalHalalas ?? 0, approvedLines: approved, deductibleHalalas: deductible })
}

async function queueItem(tx: Tx, claim: ClaimRow, job: JobRow, version: EstimateVersion | null): Promise<InsurerQueueItem> {
  const [branch] = job.branchId ? await tx.select({ name: branches.name }).from(branches).where(eq(branches.id, job.branchId)).limit(1) : []
  const totals = totalsOf(version, claim.customerContributionHalalas)
  const reviewing = claim.reviewState === 'awaiting_review' || claim.reviewState === 'awaiting_surveyor'
  return {
    claimId: claim.id,
    code: claim.claimNumber,
    versionId: version?.id ?? null,
    garageName: branch?.name ?? '',
    vehicleLabel: job.vehicleLabel,
    supplementary: version?.supplementary ?? false,
    state: claim.reviewState as InsurerReviewState,
    amountHalalas: reviewing ? totals.requestedTotalHalalas : totals.approvedTotalHalalas,
    sla: insuranceSlaOf(reviewing ? iso(claim.submittedAt) : null),
  }
}

export async function insurerQueue(tx: Tx, insurerPartnerId: string, filter: InsurerQueueFilter): Promise<InsurerQueueItem[]> {
  const rows = await tx
    .select()
    .from(insuranceClaims)
    .where(and(eq(insuranceClaims.payerPartnerId, insurerPartnerId), isNull(insuranceClaims.deletedAt), sql`${insuranceClaims.submittedAt} is not null`))
    .orderBy(asc(insuranceClaims.submittedAt))
  const out: InsurerQueueItem[] = []
  for (const claim of rows) {
    if (!claim.jobCardId) continue
    const job = await loadJob(tx, claim.jobCardId)
    const version = claim.reviewVersionId ? await loadVersion(tx, claim.reviewVersionId) : null
    const item = await queueItem(tx, claim, job, version)
    if (filter === 'new' && (item.supplementary || item.state !== 'awaiting_review')) continue
    if (filter === 'supplementary' && !item.supplementary) continue
    out.push(item)
  }
  return out
}

async function najmState(claim: ClaimRow, plate: string): Promise<'ok' | 'warn' | 'unverified'> {
  try {
    const source = accidentReportSource()
    const match = await source.match({ najmNumber: claim.najmNumber ?? '', plate, accidentDate: String(claim.incidentDate) })
    return match.matched ? 'ok' : 'warn'
  } catch (cause) {
    /* The Najm port is not configured: the check is not run, never "matched". */
    if (cause instanceof GovAccessNotConfigured) return 'unverified'
    throw cause
  }
}

/** `GET /portal/insurer/claims/:id/photos/:mediaId`: one of the claim's
 *  damage photos, for the insurer of that claim only. Another insurer's
 *  claim, or a media id that is not a photo of this claim's card: 404. */
export async function insurerClaimPhoto(
  tx: Tx,
  insurerPartnerId: string,
  claimId: string,
  mediaId: string,
): Promise<{ storageKey: string; orgId: string; mimeType: string }> {
  const { job } = await claimOfInsurer(tx, insurerPartnerId, claimId)
  const [row] = await tx
    .select({ storageKey: inspectionMedia.storageKey, orgId: inspectionMedia.orgId, mimeType: inspectionMedia.mimeType })
    .from(inspectionMedia)
    .where(and(eq(inspectionMedia.id, mediaId), eq(inspectionMedia.jobCardId, job.id), eq(inspectionMedia.kind, 'photo'), isNull(inspectionMedia.deletedAt)))
    .limit(1)
  if (!row) throw insuranceError('not_found', 'claimPhotoNotFound', 'mediaId')
  return row
}

export async function insurerReview(tx: Tx, insurerPartnerId: string, claimId: string): Promise<InsurerReviewView> {
  const { claim, job } = await claimOfInsurer(tx, insurerPartnerId, claimId)
  const version = claim.reviewVersionId ? await loadVersion(tx, claim.reviewVersionId) : null
  const lines = claimLines(version, await damagePhotoIds(tx, job.id))
  const [vehicle] = job.vehicleId ? await tx.select({ plate: vehicles.plate }).from(vehicles).where(eq(vehicles.id, job.vehicleId)).limit(1) : []
  return {
    item: await queueItem(tx, claim, job, version),
    claim: await header(tx, claim, job),
    plate: vehicle?.plate ?? '',
    sentAt: version?.sentAt ?? null,
    validation: {
      policyActive: claim.policyId ? 'ok' : 'unverified',
      najmMatched: await najmState(claim, vehicle?.plate ?? ''),
      photoCount: lines.reduce((s, l) => s + l.photoCount, 0),
      liabilityPct: claim.liabilityPct ?? 0,
      coverageType: (claim.coverageType ?? 'comprehensive') as InsurerReviewView['validation']['coverageType'],
      linesWithoutPhoto: linesWithoutPhoto(lines.map((l) => ({ lineId: l.lineId, photoCount: l.photoCount }))),
    },
    lines,
    totals: totalsOf(version, claim.customerContributionHalalas),
    noteToAssessor: claim.noteToAssessor ?? null,
    activity: await activityOf(tx, claim),
  }
}

export async function insurerDecide(
  tx: Tx,
  principal: Principal,
  insurerPartnerId: string,
  claimId: string,
  body: InsurerDecision,
  meta: Meta,
): Promise<InsurerDecisionResult> {
  const { claim, job } = await claimOfInsurer(tx, insurerPartnerId, claimId, true)
  const result = async (state: InsurerReviewState, version: EstimateVersion | null, authorizationId: string | null, replayed: boolean): Promise<InsurerDecisionResult> => ({
    claimId: claim.id,
    action: body.action,
    state,
    authorizationCode: await authorizationCode(tx, authorizationId),
    totals: totalsOf(version, claim.customerContributionHalalas),
    decidedAt: iso(claim.decidedAt ?? new Date()) as string,
    replayed,
  })
  const versionId = claim.reviewVersionId
  if (!versionId) throw insuranceError('conflict', 'notAwaitingReview', 'claimId')
  const version = await loadVersion(tx, versionId)
  if (claim.reviewState !== 'awaiting_review' && claim.reviewState !== 'awaiting_surveyor') {
    /* The same answer again (a retried request) returns what was recorded. */
    const same =
      (body.action === 'approve' && claim.reviewState === 'authorized') ||
      (body.action === 'reject' && claim.reviewState === 'rejected')
    if (same) return result(claim.reviewState as InsurerReviewState, version, claim.authorizationId, true)
    throw insuranceError('conflict', 'notAwaitingReview', 'claimId')
  }
  if (version.status !== 'sent') throw insuranceError('conflict', 'notAwaitingReview', 'versionId')
  const pending = version.lines.filter((l) => !l.rework && l.decision === 'pending')
  const actor = { channel: 'portal' as const, payerPartnerId: insurerPartnerId, note: body.reason ?? body.conditions ?? null }

  let state: InsurerReviewState
  let decided = version
  let authorizationId: string | null = claim.authorizationId
  if (body.action === 'approve') {
    const ids = new Set(body.decisions.map((d) => d.lineId))
    const known = new Set(version.lines.map((l) => l.id))
    if (body.decisions.some((d) => !known.has(d.lineId)) || pending.some((l) => !ids.has(l.id))) {
      throw insuranceError('rule_violated', 'decideEveryLine', 'decisions')
    }
    for (const d of body.decisions) {
      const line = version.lines.find((l) => l.id === d.lineId)!
      if (d.decision === 'adjusted' && (d.approvedHalalas ?? 0) >= line.totalHalalas) {
        throw insuranceError('rule_violated', 'approvedAboveRequested', 'decisions')
      }
    }
    decided = await decideLines(tx, principal, version.id, { decisions: body.decisions }, actor, meta)
    const totals = totalsOf(decided, claim.customerContributionHalalas)
    const [previous] = claim.authorizationId
      ? await tx.select().from(insuranceRepairAuthorizations).where(eq(insuranceRepairAuthorizations.id, claim.authorizationId)).limit(1)
      : []
    if (previous) {
      await tx.update(insuranceRepairAuthorizations).set({ status: 'superseded', updatedBy: principal.userId }).where(eq(insuranceRepairAuthorizations.id, previous.id))
    }
    authorizationId = ulid()
    await tx.insert(insuranceRepairAuthorizations).values({
      id: authorizationId,
      orgId: claim.orgId,
      branchId: claim.branchId,
      authorizationNumber: await nextDocumentCode(tx, 'AUTH', { yearly: true }),
      claimId: claim.id,
      jobCardId: job.id,
      scopeSummary: `Estimate version ${decided.versionNo}${decided.supplementary ? ' (supplement)' : ''}: ${decided.lines.filter((l) => l.decision === 'approved' || l.decision === 'adjusted').length} line(s) approved.`,
      authorizedHalalas: totals.insurerPaysHalalas,
      customerContributionHalalas: totals.deductibleHalalas,
      status: 'authorized',
      authorizedAt: new Date(),
      source: 'insurer',
      notes: body.conditions ?? null,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    state = 'authorized'
    await tx
      .update(insuranceClaims)
      .set({
        reviewState: state,
        authorizationId,
        conditions: body.conditions ?? null,
        decidedBy: principal.userId,
        decidedAt: sql`now()`,
        status: 'approved',
        amountApprovedHalalas: totals.approvedTotalHalalas,
        approvedBy: principal.userId,
        approvedAt: sql`now()`,
        updatedBy: principal.userId,
      })
      .where(eq(insuranceClaims.id, claim.id))
  } else if (body.action === 'reject') {
    if (pending.length > 0) {
      decided = await decideLines(
        tx,
        principal,
        version.id,
        { decisions: pending.map((l) => ({ lineId: l.id, decision: 'rejected' as const, reason: body.reason })) },
        actor,
        meta,
      )
    }
    state = 'rejected'
    await tx
      .update(insuranceClaims)
      .set({ reviewState: state, decidedBy: principal.userId, decidedAt: sql`now()`, status: 'rejected', updatedBy: principal.userId })
      .where(eq(insuranceClaims.id, claim.id))
  } else {
    state = 'awaiting_surveyor'
    await tx
      .update(insuranceClaims)
      .set({ reviewState: state, decidedBy: principal.userId, decidedAt: sql`now()`, updatedBy: principal.userId })
      .where(eq(insuranceClaims.id, claim.id))
  }
  const totals = totalsOf(decided, claim.customerContributionHalalas)
  await tx.insert(insuranceClaimDecisions).values({
    id: ulid(),
    orgId: claim.orgId,
    branchId: claim.branchId,
    claimId: claim.id,
    versionId: version.id,
    action: body.action,
    decidedBy: principal.userId,
    reason: body.reason ?? null,
    conditions: body.conditions ?? null,
    approvedTotalHalalas: body.action === 'approve' ? totals.approvedTotalHalalas : 0,
    insurerPaysHalalas: body.action === 'approve' ? totals.insurerPaysHalalas : 0,
    deductibleHalalas: body.action === 'approve' ? totals.deductibleHalalas : 0,
    authorizationId: body.action === 'approve' ? authorizationId : null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  await writeAudit(tx, {
    actor: principal,
    action: body.action === 'approve' ? 'approve' : body.action === 'reject' ? 'reject' : 'update',
    entity: 'insurance_claim',
    entityId: claim.id,
    before: { reviewState: claim.reviewState },
    after: { kind: 'insurer_decision', action: body.action, state, versionId: version.id, authorizationId },
    reason: body.reason ?? null,
    ...meta,
  })
  return { ...(await result(state, decided, authorizationId, false)), decidedAt: new Date().toISOString() }
}

/* ── I3: settlement and remittances ── */

type InvoiceRow = typeof invoices.$inferSelect

async function insurerInvoices(tx: Tx, insurerPartnerId: string | null): Promise<Array<{ invoice: InvoiceRow; claim: ClaimRow }>> {
  const claims = await tx
    .select()
    .from(insuranceClaims)
    .where(
      and(
        isNull(insuranceClaims.deletedAt),
        sql`${insuranceClaims.jobCardId} is not null`,
        insurerPartnerId ? eq(insuranceClaims.payerPartnerId, insurerPartnerId) : sql`${insuranceClaims.payerPartnerId} is not null`,
      ),
    )
  if (claims.length === 0) return []
  const partnerRows = await tx
    .select({ id: partners.id, customerId: partners.customerId })
    .from(partners)
    .where(inArray(partners.id, [...new Set(claims.map((c) => c.payerPartnerId as string))]))
  const customerOf = new Map(partnerRows.map((p) => [p.id, p.customerId]))
  const rows = await tx
    .select()
    .from(invoices)
    .where(
      and(
        inArray(invoices.jobCardId, claims.map((c) => c.jobCardId as string)),
        isNull(invoices.deletedAt),
        sql`${invoices.status} <> 'cancelled'`,
        sql`${invoices.issuedAt} is not null`,
        payerVisibleInvoice(),
      ),
    )
    .orderBy(asc(invoices.issuedAt))
  const out: Array<{ invoice: InvoiceRow; claim: ClaimRow }> = []
  for (const invoice of rows) {
    const claim = claims.find((c) => c.jobCardId === invoice.jobCardId)
    if (claim && customerOf.get(claim.payerPartnerId as string) === invoice.customerId) out.push({ invoice, claim })
  }
  return out
}

async function remittanceView(tx: Tx, row: typeof insuranceRemittances.$inferSelect): Promise<RemittanceView> {
  const payment = await paymentView(tx, row.paymentId)
  return {
    id: row.id,
    code: row.code,
    insurerPartnerId: row.insurerPartnerId,
    receivedOn: String(row.receivedOn),
    amountHalalas: row.amountHalalas,
    paymentId: row.paymentId,
    matchedInvoiceIds: [...new Set(payment.allocations.map((a) => a.invoiceId))],
    unallocatedHalalas: payment.unallocatedHalalas,
  }
}

export async function settlementView(tx: Tx, insurerPartnerId: string | null): Promise<InsuranceSettlementView> {
  const list = await insurerInvoices(tx, insurerPartnerId)
  const ids = list.map((l) => l.invoice.id)
  const shorts = ids.length ? await tx.select().from(shortPays).where(and(inArray(shortPays.invoiceId, ids), isNull(shortPays.deletedAt))) : []
  const t = today()
  const facts = list.map(({ invoice }) => ({
    totalHalalas: invoice.totalHalalas,
    receivedHalalas: invoice.paidHalalas,
    shortPaidHalalas: shorts.filter((s) => s.invoiceId === invoice.id).reduce((s, r) => s + r.shortfallHalalas, 0),
    dueDate: String(invoice.dueDate),
  }))
  const allocs = ids.length
    ? await tx.select({ paymentId: paymentAllocations.paymentId }).from(paymentAllocations).where(and(inArray(paymentAllocations.invoiceId, ids), isNull(paymentAllocations.deletedAt)))
    : []
  const [latest] = await tx
    .select()
    .from(insuranceRemittances)
    .where(and(isNull(insuranceRemittances.deletedAt), insurerPartnerId ? eq(insuranceRemittances.insurerPartnerId, insurerPartnerId) : undefined))
    .orderBy(desc(insuranceRemittances.createdAt))
    .limit(1)
  return {
    insurerPartnerId,
    kpis: settlementKpisOf(facts, new Set(allocs.map((a) => a.paymentId)).size, t),
    invoices: list.map(({ invoice, claim }, i) => {
      const s = settlementStatusOf(facts[i]!, t)
      const open = shorts.find((r) => r.invoiceId === invoice.id && r.resolution === 'dispute')
      return {
        claimId: claim.id,
        claimCode: claim.claimNumber,
        invoiceId: invoice.id,
        invoiceCode: invoice.code,
        zatcaStatus: billingStatusOf(invoice),
        totalHalalas: invoice.totalHalalas,
        receivedHalalas: invoice.paidHalalas,
        shortPaidHalalas: facts[i]!.shortPaidHalalas,
        outstandingHalalas: Math.max(0, invoice.totalHalalas - invoice.paidHalalas - facts[i]!.shortPaidHalalas),
        paymentStatus: s.status,
        days: s.days,
        shortPayId: open?.id ?? null,
      }
    }),
    latestRemittance: latest ? await remittanceView(tx, latest) : null,
  }
}

export async function recordRemittance(tx: Tx, principal: Principal, body: RemittanceCreate, meta: Meta): Promise<RemittanceView> {
  const [insurer] = await tx.select({ id: partners.id }).from(partners).where(and(eq(partners.id, body.insurerPartnerId), isNull(partners.deletedAt))).limit(1)
  if (!insurer) throw notFound('Insurer')
  if (body.allocations?.length) {
    const sum = body.allocations.reduce((s, a) => s + a.amountHalalas, 0)
    if (sum > body.amountHalalas) throw insuranceError('rule_violated', 'remittanceOverAmount', 'allocations')
    const mine = new Set((await insurerInvoices(tx, body.insurerPartnerId)).map((l) => l.invoice.id))
    if (body.allocations.some((a) => !mine.has(a.invoiceId))) throw insuranceError('rule_violated', 'remittanceNotInsurerInvoice', 'allocations')
  }
  const paymentId = await recordPartnerPayment(
    tx,
    principal,
    { partnerId: body.insurerPartnerId, amountHalalas: body.amountHalalas, method: 'Bank transfer', paidOn: body.receivedOn, reference: body.reference, note: 'Insurer remittance' },
    meta,
  )
  await allocatePayment(
    tx,
    principal,
    paymentId,
    body.allocations?.length ? { mode: 'explicit', allocations: body.allocations } : { mode: 'oldest_first' },
    meta,
  )
  const id = ulid()
  const [row] = await tx
    .insert(insuranceRemittances)
    .values({
      id,
      orgId: principal.orgId,
      branchId: null,
      code: await nextDocumentCode(tx, 'RMT', { yearly: true }),
      insurerPartnerId: body.insurerPartnerId,
      receivedOn: body.receivedOn,
      amountHalalas: body.amountHalalas,
      reference: body.reference,
      paymentId,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })
    .returning()
  await writeAudit(tx, { actor: principal, action: 'create', entity: 'insurance_remittance', entityId: id, after: row, ...meta })
  return remittanceView(tx, row!)
}

/* ── I4: the policyholder ── */

async function claimOfCustomer(tx: Tx, customerId: string | null | undefined, claimId: string): Promise<{ claim: ClaimRow; job: JobRow }> {
  const [claim] = await tx.select().from(insuranceClaims).where(and(eq(insuranceClaims.id, claimId), isNull(insuranceClaims.deletedAt))).limit(1)
  const job = claim?.jobCardId ? await loadJob(tx, claim.jobCardId).catch(() => null) : null
  if (!claim || !job || !customerId || job.customerId !== customerId) throw notFound('Claim')
  return { claim, job }
}

export async function customerTracker(tx: Tx, customerId: string | null | undefined, claimId: string): Promise<CustomerClaimTracker> {
  const { claim, job } = await claimOfCustomer(tx, customerId, claimId)
  const progress = await progressOf(tx, claim, job, true)
  const { current, done } = customerStepsOf(progress)
  const [branch] = job.branchId ? await tx.select({ name: branches.name }).from(branches).where(eq(branches.id, job.branchId)).limit(1) : []
  const [deductibleInvoice] = await tx
    .select({ id: invoices.id, subtotalHalalas: invoices.subtotalHalalas, discountHalalas: invoices.discountHalalas, taxHalalas: invoices.taxHalalas, totalHalalas: invoices.totalHalalas })
    .from(invoices)
    .where(
      and(
        eq(invoices.jobCardId, job.id),
        eq(invoices.customerId, job.customerId as string),
        isNull(invoices.deletedAt),
        sql`${invoices.status} <> 'cancelled'`,
        /* The policyholder sees an invoice only once ZATCA has it; before
         * that, the rule's split below (never a draft's totals). */
        payerVisibleInvoice(),
      ),
    )
    .limit(1)
  const at: Record<string, string | null> = {
    checked_in: iso(job.createdAt),
    sent: iso(claim.submittedAt),
    approved: claim.authorizationId ? iso(claim.decidedAt) : null,
    deductible: iso(claim.deductiblePaidAt),
    repair_qc: null,
    collect_rate: null,
  }
  return {
    claimId: claim.id,
    code: claim.claimNumber,
    vehicleLabel: job.vehicleLabel,
    garageName: branch?.name ?? '',
    state: claim.reviewState as InsurerReviewState,
    currentStep: current,
    steps: INSURANCE_CUSTOMER_STEPS.map((step) => ({ step, done: done[step], at: done[step] ? (at[step] ?? null) : null })),
    deductibleHalalas: claim.customerContributionHalalas,
    deductiblePaid: progress.deductiblePaid,
    deductibleInvoiceId: deductibleInvoice?.id ?? null,
    deductibleTotals: deductibleInvoice
      ? {
          subtotalHalalas: deductibleInvoice.subtotalHalalas - deductibleInvoice.discountHalalas,
          vatHalalas: deductibleInvoice.taxHalalas,
          totalHalalas: deductibleInvoice.totalHalalas,
        }
      : deductibleInvoiceTotalsOf(claim.customerContributionHalalas),
  }
}

/** I4 "pay the deductible": no payment rail is contracted, so this always
 *  refuses with `GovAccessNotConfigured` once the claim is found unpaid. */
export async function payDeductible(tx: Tx, customerId: string | null | undefined, claimId: string, rail: PaymentRailId): Promise<never> {
  const { claim } = await claimOfCustomer(tx, customerId, claimId)
  if (claim.deductiblePaidAt || claim.customerContributionHalalas === 0) throw insuranceError('conflict', 'deductibleAlreadyPaid', 'claimId')
  paymentRail(rail, 'insurance_deductible')
  throw insuranceError('conflict', 'deductiblePaymentNotConfigured')
}
