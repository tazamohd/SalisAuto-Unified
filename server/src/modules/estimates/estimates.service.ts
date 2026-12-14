/** Estimates rules: creating an estimate from its lines, editing it, the
 *  approval against a ceiling, rejection, and tracking a declined line.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `estimates.repository.ts`; the `estimates` grant is checked by the route
 *  before any of this runs. Two things other files own reach this service
 *  as functions the route hands in — the automatic stage move
 *  (`modules/stage-gates/stage-gates.service.ts`) and the findings settlement, which records the
 *  request on each finding's audit row — so this layer never imports a
 *  route file.
 */
import { ulid } from 'ulid'
import {
  fieldHidden,
  type DeclinedJobDeclineBody,
  type EstimateCreate,
  type EstimateUpdate,
  type JobStage,
} from '@salis/contract'
import { checkEstimateFresh, computeInvoiceTotals, lineAmountHalalas } from '@salis/contract/rules'
import { writeAudit } from '../../audit/audit'
import { nextDocumentCode } from '../../db/document-sequences'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, forbidden, notFound, ruleViolated } from '../../http/errors'
import { assertFleetContractUsable } from '../fleets/fleets.service'
import { assertTransition } from '../../writers/writers'
import { requireApproval, requireDifferentApprover } from '../../security/permissions'
import * as repo from './estimates.repository'
import type { EstimateLineRow, EstimateRow } from './estimates.repository'

export type { EstimateLineRow, EstimateRow } from './estimates.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** Moves a job card one stage on by itself — `autoAdvanceJob` in
 *  `modules/stage-gates/stage-gates.service.ts`, handed in by the route. */
export type AdvanceJob = (
  tx: Tx,
  principal: Principal,
  jobCardId: string | null | undefined,
  from: JobStage,
  to: JobStage,
  reason: string,
  meta: AuditMeta,
) => Promise<unknown>

/** Carries a staff-recorded decline onto the inspection findings an advisor
 *  released onto these lines (GL-06). The route builds it from
 *  `settleFindingsForLines`, which records the request on each finding's
 *  audit row. */
export type SettleFindings = (tx: Tx, declinedLineIds: string[]) => Promise<void>

/* ──────────────────────────────────────────────────────────── loading */

/** One live estimate by id or code, optionally locked; 404 when none. */
export async function loadEstimate(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<EstimateRow> {
  const row = await repo.findEstimate(tx, ref, options)
  if (!row) throw notFound('Estimate')
  return row
}

/** The next `EST-NNNN` in the organization, from the org-wide
 *  `document_sequences` counter (never resets: the format carries no year).
 *  A branch-narrowed `count(*)` used to reissue another branch's code. */
async function nextEstimateCode(tx: Tx): Promise<string> {
  return nextDocumentCode(tx, 'EST', { yearly: false })
}

type LineInput = EstimateCreate['lines'][number]

function lineValues(principal: Principal, estimateId: string, lines: readonly LineInput[]) {
  return lines.map((line: LineInput, index: number) => ({
    id: ulid(),
    orgId: principal.orgId,
    branchId: principal.branchId,
    estimateId,
    description: line.description,
    descriptionAr: line.descriptionAr ?? null,
    kind: line.kind,
    qty: line.qty,
    unitPriceHalalas: line.unitPriceHalalas,
    partSku: line.partSku ?? null,
    sort: index,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  }))
}

/* ──────────────────────────────────────────────────────────── create */

export async function createEstimate(
  tx: Tx,
  principal: Principal,
  body: EstimateCreate,
  meta: AuditMeta = {},
): Promise<EstimateRow> {
  /* Workshop flow phase 3: an estimate opened for a job card is for that
   * card's customer and vehicle. A caller that names only the card (the
   * estimate stage screen) gets them from it, under the caller's own RLS,
   * so the approval link has a phone to go to; what a caller does send is
   * kept. A card the caller cannot see adds nothing. */
  let input = body
  if (input.jobCardId && (!input.customerId || !input.vehicleId)) {
    const job = await repo.findJobParties(tx, input.jobCardId)
    if (job) {
      input = {
        ...input,
        customerId: input.customerId ?? job.customerId ?? undefined,
        vehicleId: input.vehicleId ?? job.vehicleId ?? undefined,
      }
    }
  }

  /* SALIS §12 rule 2: an estimate for a fleet customer is a transaction
   * raised against its service contract, so the contract must be usable
   * now. A no-op for a walk-in or an individual customer. */
  await assertFleetContractUsable(tx, input.customerId)

  const totals = computeInvoiceTotals(
    input.lines.map((line: LineInput) => ({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas })),
  )
  const id = ulid()
  const row = await repo.insertEstimate(tx, {
    id,
    orgId: principal.orgId,
    branchId: principal.branchId,
    code: await nextEstimateCode(tx),
    jobCardId: input.jobCardId ?? null,
    customerId: input.customerId ?? null,
    customerName: input.customerName,
    vehicleId: input.vehicleId ?? null,
    vehicleLabel: input.vehicleLabel,
    subtotalHalalas: totals.subtotalHalalas,
    taxHalalas: totals.taxHalalas,
    discountHalalas: totals.discountHalalas,
    totalHalalas: totals.totalHalalas,
    status: 'draft',
    validUntil: input.validUntil ? new Date(input.validUntil) : null,
    submittedBy: principal.userId,
    notes: input.notes ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Estimate')

  await repo.insertLines(tx, lineValues(principal, id, input.lines))

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'estimate',
    entityId: id,
    after: row,
    ...meta,
  })
  return row
}

/* ────────────────────────────────────────────────────────────── edit */

export async function updateEstimate(
  tx: Tx,
  principal: Principal,
  id: string,
  input: EstimateUpdate,
  meta: AuditMeta = {},
): Promise<EstimateRow> {
  const before = await loadEstimate(tx, id)
  /* A status move by edit is checked first, against the lifecycle and its
   * edit whitelist: PATCH may move only among draft, sent and expired.
   * Writing `approved` here used to bypass the ceiling, segregation of
   * duties and freshness checks of `/approve`; writing `rejected` skipped
   * the reason and the declined-job capture; and a rejected estimate could
   * be edited back to life. All three are 422 now. An edit that moves no
   * status on an approved estimate is still the 409 below. */
  if (input.status && input.status !== before.status) {
    assertTransition('estimate', before.status, input.status, { via: 'edit' })
  }
  if (before.status === 'approved') {
    throw conflict('An approved estimate cannot be edited. Raise a revision instead.')
  }

  const patch: Record<string, unknown> = { updatedBy: principal.userId }
  if (input.customerName) patch.customerName = input.customerName
  if (input.vehicleLabel) patch.vehicleLabel = input.vehicleLabel
  if (input.notes !== undefined) patch.notes = input.notes
  if (input.status) patch.status = input.status

  if (input.lines) {
    /* The discount is kept across a line edit rather than recomputed away.
     * `PATCH /invoices/:id` has always done this (`… ?? before.discount…`);
     * without it, saving an estimate after applying a promotion would drop
     * the discount while `discount_code_id` still named the code — a
     * redemption spent for money nobody got. The discount is recomputed
     * against the new lines by `computeInvoiceTotals` either way, so the
     * header still reconciles with the lines that are actually stored. */
    const totals = computeInvoiceTotals(
      input.lines.map((l: LineInput) => ({ qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })),
      before.discountHalalas,
    )
    Object.assign(patch, totals)
    await repo.deleteLines(tx, before.id)
    await repo.insertLines(tx, lineValues(principal, before.id, input.lines))
  }

  const after = await repo.updateEstimateAtVersion(tx, before.id, before.version, patch)
  if (!after) throw conflict('This estimate changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'estimate',
    entityId: after.id,
    before,
    after,
    ...meta,
  })
  return after
}

/* ───────────────────────────────────────────────────────────── lines */

/** An estimate's lines, with unit prices nulled for a role the "Estimate
 *  prices" rule hides them from. */
export async function estimateLinesFor(tx: Tx, principal: Principal, id: string) {
  const estimate = await loadEstimate(tx, id)
  /* P0-2: an own-scoped technician reads only the estimates of the jobs
   *  assigned to them. The job_cards select runs under the caller's RLS,
   * where r_own has already narrowed it to those jobs — so an estimate
   * on anyone else's card is simply not found, the same answer the
   * collection detail route gives, not a special one. */
  if (principal.scope === 'own') {
    const visible = await repo.findVisibleJobCard(tx, estimate.jobCardId ?? '')
    if (!visible) throw notFound('Estimate')
  }
  const rows = await repo.listLines(tx, estimate.id)
  /* P0-2: the lines' unit prices are the "Estimate prices" field rule —
   * the same rule that nulls the estimate row's totals. A technician
   * reads WHAT was agreed, not what it costs. */
  const hidePrices = fieldHidden('Estimate prices', principal.role)
  return { rows: rows.map((row) => (hidePrices ? { ...row, unitPriceHalalas: null } : row)) }
}

/* ─────────────────────────────────────────────────────────── approve */

export async function approveEstimate(
  tx: Tx,
  principal: Principal,
  id: string,
  reason: string | null,
  advanceJob: AdvanceJob,
  meta: AuditMeta = {},
): Promise<EstimateRow> {
  const before = await loadEstimate(tx, id, { forUpdate: true })
  /* Approving twice is a 409 (it already happened; reload). Any other
   * state the lifecycle does not let reach `approved` — rejected, and an
   * estimate already marked expired whatever its validUntil says — is a
   * 422 from the table. */
  if (before.status === 'approved') throw conflict('This estimate is already approved.')
  assertTransition('estimate', before.status, 'approved', { allowSame: false })

  const stale = checkEstimateFresh({
    validUntil: before.validUntil ? before.validUntil.toISOString() : null,
  })
  if (stale) throw ruleViolated(stale.message)

  /* Ceiling first, then segregation of duties. Both are refusals, but they
   * mean different things: one says escalate, the other says find someone
   * else. */
  requireApproval(principal, before.totalHalalas)
  requireDifferentApprover(principal, before.submittedBy)
  /* The same rule from the other side: whoever signed for the customer
   * (`/sign-on-behalf`) cannot also be the shop's approval. Two people
   * must stand behind an estimate nobody heard the customer accept
   * through their own device. */
  if (before.customerSignedByUserId && before.customerSignedByUserId === principal.userId) {
    throw forbidden('You signed this estimate for the customer, so someone else must approve it.')
  }

  const after = await repo.approveAtVersion(tx, before.id, before.version, principal.userId)
  if (!after) throw conflict('This estimate changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: 'approve',
    entity: 'estimate',
    entityId: after.id,
    before: { status: before.status, totalHalalas: before.totalHalalas },
    after: { status: after.status, approvedBy: after.approvedBy },
    reason,
    ...meta,
  })
  /* Workshop flow: the shop's approval of an estimate the customer has
   * already signed is the last thing repair waits on. */
  if (after.customerSignedAt) {
    await advanceJob(tx, principal, after.jobCardId, 'estimate', 'repair', 'estimate approved and signed', meta)
  }
  return after
}

/* ──────────────────────────────────────────────────────────── reject */

export async function rejectEstimate(
  tx: Tx,
  principal: Principal,
  id: string,
  reason: string,
  settleFindings: SettleFindings,
  meta: AuditMeta = {},
): Promise<EstimateRow> {
  /* Locked like `/approve`, so an approve and a reject racing on the same
   * estimate serialise instead of both reading the old status. Rejecting
   * twice is a 409 (it used to write a second reject audit row and re-run
   * the declined-job capture); rejecting an approved estimate is a 422
   * from the lifecycle table. */
  const before = await loadEstimate(tx, id, { forUpdate: true })
  if (before.status === 'rejected') throw conflict('This estimate is already rejected.')
  assertTransition('estimate', before.status, 'rejected', { allowSame: false })
  const after = await repo.updateEstimateAtVersion(tx, before.id, before.version, {
    status: 'rejected',
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This estimate changed since you loaded it.')

  await writeAudit(tx, {
    actor: principal,
    action: 'reject',
    entity: 'estimate',
    entityId: after.id,
    before: { status: before.status },
    after: { status: after.status },
    reason,
    ...meta,
  })

  /* Declined Job Tracking (Sprint 1, P0): a whole-estimate rejection
   * declines every line on it. One row per line, skipping any line a
   * per-line decline already tracks (the unique index would refuse the
   * duplicate anyway; checking first keeps this a clean no-op rather than
   * a swallowed conflict). */
  const lines = await repo.listLinesUnordered(tx, before.id)
  const alreadyTracked = await activeDeclinedLineIds(tx, before.orgId, lines.map((l) => l.id))
  for (const line of lines) {
    if (alreadyTracked.has(line.id)) continue
    await recordDeclinedJob(
      tx,
      principal,
      {
        estimate: after,
        line,
        reasonCategory: 'other',
        reasonNotes: reason,
        safetySeverity: 'monitor',
        followUpDate: null,
      },
      meta,
    )
  }

  /* GL-06: the findings an advisor released onto these lines carry the
   * same answer, stamped as recorded by staff. */
  await settleFindings(tx, lines.map((l) => l.id))

  return after
}

/* ─────────────────────────────────────────────────────── decline line */

export async function declineLine(
  tx: Tx,
  principal: Principal,
  id: string,
  lineId: string,
  input: DeclinedJobDeclineBody,
  settleFindings: SettleFindings,
  meta: AuditMeta = {},
): Promise<Record<string, unknown>> {
  const estimate = await loadEstimate(tx, id)
  if (estimate.status === 'approved') {
    throw conflict('An approved estimate’s lines cannot be declined.')
  }
  const line = await repo.findLine(tx, estimate.id, lineId)
  if (!line) throw notFound('Estimate line')

  const alreadyTracked = await activeDeclinedLineIds(tx, estimate.orgId, [line.id])
  if (alreadyTracked.has(line.id)) {
    throw conflict('This line is already tracked as declined.')
  }

  const declined = await recordDeclinedJob(
    tx,
    principal,
    {
      estimate,
      line,
      reasonCategory: input.reasonCategory,
      reasonNotes: input.reasonNotes ?? null,
      safetySeverity: input.safetySeverity,
      followUpDate: input.followUpDate ?? null,
    },
    meta,
  )
  /* GL-06: a released finding on this line is declined with it. */
  await settleFindings(tx, [line.id])
  return declined
}

/* ───────────────────────────────────────────────────── declined jobs */

/** Line ids among `lineIds` that already carry an *active* (`status =
 *  'declined'`) tracking row — the same predicate the partial unique index
 *  enforces, read back before the insert so a duplicate is a clean skip or a
 *  friendly 409 rather than a raw constraint violation. */
async function activeDeclinedLineIds(tx: Tx, orgId: string, lineIds: readonly string[]): Promise<Set<string>> {
  if (lineIds.length === 0) return new Set()
  const rows = await repo.listActiveDeclines(tx, orgId, lineIds)
  return new Set(rows.map((r) => r.estimateLineId).filter((v): v is string => v !== null))
}

async function recordDeclinedJob(
  tx: Tx,
  principal: Principal,
  input: {
    estimate: EstimateRow
    line: EstimateLineRow
    reasonCategory: string
    reasonNotes: string | null
    safetySeverity: string
    followUpDate: string | null
  },
  meta: AuditMeta,
): Promise<Record<string, unknown>> {
  const { estimate, line } = input
  const id = ulid()
  const row = await repo.insertDeclinedJob(tx, {
    id,
    orgId: estimate.orgId,
    branchId: estimate.branchId,
    estimateId: estimate.id,
    estimateLineId: line.id,
    jobCardId: estimate.jobCardId ?? null,
    customerId: estimate.customerId ?? null,
    customerName: estimate.customerName,
    vehicleId: estimate.vehicleId ?? null,
    vehicleLabel: estimate.vehicleLabel,
    advisorId: principal.userId,
    description: line.description,
    reasonCategory: input.reasonCategory,
    reasonNotes: input.reasonNotes,
    safetySeverity: input.safetySeverity,
    valueHalalas: lineAmountHalalas({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas }),
    status: 'declined',
    followUpDate: input.followUpDate,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Declined job')

  await writeAudit(tx, {
    actor: principal,
    action: 'decline',
    entity: 'declined_job',
    entityId: id,
    after: row,
    reason: input.reasonNotes,
    ...meta,
  })
  return row as Record<string, unknown>
}
