/** Procurement: requisitions, purchase orders and receiving (F-022) — the
 *  rules. The HTTP layer is `routes/procurement.ts`; every query is in
 *  `procurement.repository.ts`.
 *
 *  The golden path is requisition → purchase order → receiving, and the money
 *  and stock invariants are enforced here rather than in a screen:
 *
 *   - A requisition is raised (draft), submitted, then approved or rejected.
 *     Its estimated total is summed from the lines by the server.
 *   - A purchase order is raised (optionally from an approved requisition), its
 *     total summed subtotal + VAT from the lines. Approval checks the same
 *     three things the estimate does, in order: the permission, the SAR ceiling
 *     for the role against the PO total, and segregation of duties — the raiser
 *     may not approve (`requireDifferentApprover`, SOD "Raise purchase order" /
 *     "Approve purchase order").
 *   - Receiving books quantities against the order's lines under the invariant
 *     `received ≤ ordered` (§5b). An over-receipt is refused unless it is
 *     explicitly approved by a caller who holds procurement approval authority —
 *     never accepted silently. Receiving is idempotent (`Idempotency-Key`, like
 *     inventory movements), because a retried receipt would otherwise book the
 *     quantity twice.
 *
 *  Receiving moves stock (DF-004). It did not, and the objection recorded here
 *  was a fair one: a PO line's part reference is optional free text that need
 *  not resolve to a `parts` row, so booking stock for the lines that happen to
 *  resolve and *silently* skipping the rest would be half-wired and dishonest.
 *
 *  The answer is to stop it being silent rather than to keep stock unmoved.
 *  Every received line is now reported as one of two outcomes: `stocked`, with
 *  the part it moved and the new on-hand, or `notStocked`, with the reason —
 *  the line names no part, or names one this organization does not carry. Both
 *  lists come back in the response and both go into the audit row, so a
 *  storekeeper can see exactly what did and did not reach the shelf. Two
 *  ledgers that never reconcile were the worse failure: `received_qty` said the
 *  goods had arrived while `parts.on_hand` said they had not, and nothing
 *  compared them.
 *
 *  Gated on `procurement`. Money is integer halalas; no total is client-sent.
 */
import {
  type GoodsReceipt,
  type PurchaseOrderCreate,
  type PurchaseOrderReceiveBody,
  type PurchaseOrderUpdate,
  type RequisitionCreate,
  type RequisitionUpdate,
} from '@salis/contract'
import {
  checkPurchaseOrderAmendment,
  checkPurchaseOrderApprovable,
  checkPurchaseOrderExpectedDate,
  checkPurchaseOrderSendDate,
  checkPurchaseOrderSendable,
  checkReceive,
  nextMovingAverageCost,
  purchaseOrderTotals,
  requisitionEstimatedTotalHalalas,
} from '@salis/contract/rules'
import { ulid } from 'ulid'
import { supplierDocumentPosting } from '../../accounting/accounts'
import { postJournalEntry } from '../../accounting/posting'
import { writeAudit } from '../../audit/audit'
import { orgDay, orgTimeZone } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, notFound, ruleViolated } from '../../http/errors'
import { hasPermission, requireApproval, requireDifferentApprover } from '../../security/permissions'
import { applyShelf, defaultShelf } from '../../services/branch-stock'
import { recordGoodsReceipt, type ReceivedLine } from '../../services/parts/flow'
import { stockHolds } from '../../services/parts/stock-ops'
import { insertRequisitionLines, nextCode } from '../../services/procurement'
import {
  activeChainProblem,
  approveStep,
  liveRun,
  presentRun,
  rejectRun,
  runsForSubject,
  startRun,
} from '../../workflow/runner'
import { assertTransition } from '../../writers/writers'
import * as repo from './procurement.repository'
import { NOW, type PurchaseOrderRow, type RequisitionRow } from './procurement.repository'

export type { PurchaseOrderRow, RequisitionRow } from './procurement.repository'

/** Request facts for the audit trail. */
export type AuditMeta = Partial<RequestMeta>

/** The approval-chain view a requisition action returns beside the row. */
export type WorkflowView = ReturnType<typeof presentRun>

const MODULE = 'procurement'

/* ------------------------------------------------------------- loaders */

export async function loadRequisition(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<RequisitionRow> {
  const row = await repo.findRequisition(tx, ref, options.forUpdate ?? false)
  if (!row) throw notFound('Requisition')
  return row
}

export async function loadPurchaseOrder(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<PurchaseOrderRow> {
  const row = await repo.findPurchaseOrder(tx, ref, options.forUpdate ?? false)
  if (!row) throw notFound('Purchase order')
  return row
}

async function loadSupplier(tx: Tx, ref: string) {
  const row = await repo.findSupplier(tx, ref)
  if (!row) throw notFound('Supplier')
  return row
}

/** An optimistic-concurrency update guarded on the row's version, audited by
 *  the caller. Returns the new row or throws a 409 if it changed underfoot. */
async function updateRow<T extends { id: string; version: number }>(
  tx: Tx,
  table: 'requisition' | 'purchaseOrder',
  before: T,
  patch: Record<string, unknown>,
): Promise<T> {
  const after = await repo.updateVersioned(tx, table, before, patch)
  if (!after) throw conflict('This record changed since you loaded it.')
  return after
}

async function insertPurchaseOrderLines(
  tx: Tx,
  principal: { orgId: string; branchId: string | null; userId: string },
  purchaseOrderId: string,
  lines: readonly {
    partSku?: string
    description: string
    descriptionAr?: string
    qty: number
    unitPriceHalalas: number
  }[],
): Promise<void> {
  await repo.insertPurchaseOrderLines(
    tx,
    lines.map((line, index) => ({
      id: ulid(),
      orgId: principal.orgId,
      branchId: principal.branchId,
      purchaseOrderId,
      partSku: line.partSku ?? null,
      description: line.description,
      descriptionAr: line.descriptionAr ?? null,
      qty: line.qty,
      receivedQty: 0,
      unitPriceHalalas: line.unitPriceHalalas,
      sort: index,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })),
  )
}

/* ════════════════════════════════════════════════════════ requisitions */

/** Raises a draft requisition; its estimated total is summed from the lines. */
export async function createRequisition(
  tx: Tx,
  principal: Principal,
  input: RequisitionCreate,
  meta: AuditMeta,
): Promise<RequisitionRow> {
  const estimatedTotalHalalas = requisitionEstimatedTotalHalalas(input.lines)
  const id = ulid()
  const row = await repo.insertRequisition(tx, {
    id,
    orgId: principal.orgId,
    branchId: principal.branchId,
    code: await nextCode(tx, 'REQ'),
    requesterName: input.requesterName,
    department: input.department ?? null,
    priority: input.priority ?? 'normal',
    status: 'draft',
    neededBy: input.neededBy ?? null,
    estimatedTotalHalalas,
    notes: input.notes ?? null,
    submittedBy: principal.userId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Requisition')

  await insertRequisitionLines(tx, principal, id, input.lines)
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'requisition',
    entityId: id,
    after: row,
    ...meta,
  })
  return row
}

/** Edits a draft requisition; new lines replace the old and re-sum the total. */
export async function updateRequisition(
  tx: Tx,
  principal: Principal,
  id: string,
  input: RequisitionUpdate,
  meta: AuditMeta,
): Promise<RequisitionRow> {
  const before = await loadRequisition(tx, id)
  if (before.status !== 'draft') {
    throw conflict('Only a draft requisition can be edited.')
  }

  const patch: Record<string, unknown> = { updatedBy: principal.userId }
  if (input.requesterName) patch.requesterName = input.requesterName
  if (input.department !== undefined) patch.department = input.department
  if (input.priority) patch.priority = input.priority
  if (input.neededBy !== undefined) patch.neededBy = input.neededBy
  if (input.notes !== undefined) patch.notes = input.notes
  if (input.lines) {
    patch.estimatedTotalHalalas = requisitionEstimatedTotalHalalas(input.lines)
    await repo.deleteRequisitionLines(tx, before.id)
    await insertRequisitionLines(tx, principal, before.id, input.lines)
  }

  const after = await updateRow(tx, 'requisition', before, patch)
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'requisition',
    entityId: after.id,
    before,
    after,
    ...meta,
  })
  return after
}

export async function submitRequisition(
  tx: Tx,
  principal: Principal,
  id: string,
  meta: AuditMeta,
): Promise<{ row: RequisitionRow; workflow: WorkflowView | null }> {
  const before = await loadRequisition(tx, id, { forUpdate: true })
  /* Submitting twice is a 409 (it already happened; reload). Any other
   * non-draft state is a 422 from the lifecycle table
   * (`REQUISITION_STATUS_TRANSITIONS`); see `rules/transitions.ts` for the
   * 409/422 split every lifecycle route follows. */
  if (before.status === 'submitted') throw conflict('This requisition is already submitted.')
  assertTransition('requisition', before.status, 'submitted', { allowSame: false })
  const after = await updateRow(tx, 'requisition', before, {
    status: 'submitted',
    submittedBy: principal.userId,
    updatedBy: principal.userId,
  })
  /* If the organization has drawn an active approval chain for
   * requisitions, this submission starts a run and approval walks it
   * (V5-09). With no chain, `startRun` returns null and everything below
   * — and the approve route — behaves exactly as it did before. */
  const run = await startRun(tx, principal, {
    subjectKind: 'requisition',
    subjectId: after.id,
    subjectReference: after.code,
    /* The requisition's own organization, not the caller's: for a
     * platform-scoped principal the two differ, and the chain that applies
     * is the one belonging to the organization the request is for. */
    orgId: after.orgId,
    branchId: after.branchId ?? null,
    amountHalalas: after.estimatedTotalHalalas,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'requisition',
    entityId: after.id,
    before: { status: before.status },
    after: { status: after.status, workflowRunId: run?.run.id ?? null },
    ...meta,
  })
  return { row: after, workflow: run ? presentRun(run) : null }
}

export async function approveRequisition(
  tx: Tx,
  principal: Principal,
  id: string,
  reason: string | null,
  meta: AuditMeta,
): Promise<{ row: RequisitionRow; workflow: WorkflowView | null }> {
  const before = await loadRequisition(tx, id, { forUpdate: true })
  /* Approving twice is a 409; draft, rejected and ordered cannot reach
   * approved and are a 422 from the lifecycle table. */
  if (before.status === 'approved') throw conflict('This requisition is already approved.')
  assertTransition('requisition', before.status, 'approved', { allowSame: false })

  /* An approval chain, if this submission started one (V5-09). The chain
   * decides *who* approves and *in what order*; it never relaxes the two
   * checks below, which `approveStep` applies against the amount the run
   * froze at submission. Mid-chain the requisition deliberately stays
   * `submitted` — a request that has cleared two of three signatures is
   * not approved, and saying so would be the dishonest half of this
   * feature. */
  const run = await liveRun(tx, 'requisition', before.id, before.orgId, { forUpdate: true })
  if (run) {
    const outcome = await approveStep(tx, principal, run, MODULE, reason)
    if (!outcome.finished) {
      await writeAudit(tx, {
        actor: principal,
        action: 'approve',
        entity: 'requisition',
        entityId: before.id,
        before: { status: before.status, workflowStep: run.run.currentStep },
        after: { status: before.status, workflowStep: outcome.view.run.currentStep },
        reason,
        ...meta,
      })
      return { row: before, workflow: presentRun(outcome.view) }
    }
    /* The last step cleared: fall through and settle the requisition, so
     * the approved state, its stamps and its audit row are written by the
     * one path that has always written them. */
    const after = await updateRow(tx, 'requisition', before, {
      status: 'approved',
      approvedBy: principal.userId,
      approvedAt: NOW,
      updatedBy: principal.userId,
    })
    await writeAudit(tx, {
      actor: principal,
      action: 'approve',
      entity: 'requisition',
      entityId: after.id,
      before: { status: before.status, estimatedTotalHalalas: before.estimatedTotalHalalas },
      after: {
        status: after.status,
        approvedBy: after.approvedBy,
        workflowRunId: outcome.view.run.id,
      },
      reason,
      ...meta,
    })
    return { row: after, workflow: presentRun(outcome.view) }
  }

  /* No chain: the single-step approval, unchanged.
   * Ceiling first (against the estimated total), then segregation of duties —
   * the same order as the estimate approval. */
  requireApproval(principal, before.estimatedTotalHalalas, MODULE)
  requireDifferentApprover(principal, before.submittedBy)

  const after = await updateRow(tx, 'requisition', before, {
    status: 'approved',
    approvedBy: principal.userId,
    approvedAt: NOW,
    updatedBy: principal.userId,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'approve',
    entity: 'requisition',
    entityId: after.id,
    before: { status: before.status, estimatedTotalHalalas: before.estimatedTotalHalalas },
    after: { status: after.status, approvedBy: after.approvedBy },
    reason,
    ...meta,
  })
  return { row: after, workflow: null }
}

export async function rejectRequisition(
  tx: Tx,
  principal: Principal,
  id: string,
  reason: string,
  meta: AuditMeta,
): Promise<{ row: RequisitionRow; workflow: WorkflowView | null }> {
  const before = await loadRequisition(tx, id, { forUpdate: true })
  /* Rejecting twice is a 409 (it used to be accepted, writing a second
   * reject audit row); approved and ordered cannot reach rejected and are
   * a 422 from the lifecycle table. */
  if (before.status === 'rejected') throw conflict('This requisition is already rejected.')
  assertTransition('requisition', before.status, 'rejected', { allowSame: false })

  /* A rejection ends the chain wherever it had reached: the current step
   * records who rejected it and why, and the steps after it become
   * `skipped` rather than staying pending beside a settled run (V5-09).
   * One rejection is enough — a chain exists to add approvers, not to make
   * a refusal need seconding. */
  const run = await liveRun(tx, 'requisition', before.id, before.orgId, { forUpdate: true })
  const settled = run ? await rejectRun(tx, principal, run, MODULE, reason) : null

  const after = await updateRow(tx, 'requisition', before, {
    status: 'rejected',
    updatedBy: principal.userId,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'reject',
    entity: 'requisition',
    entityId: after.id,
    before: { status: before.status },
    after: { status: after.status, workflowRunId: settled?.run.id ?? null },
    reason,
    ...meta,
  })
  return { row: after, workflow: settled ? presentRun(settled) : null }
}

/** Every approval run a requisition has walked, the live one, and — when the
 *  organization's active chain cannot be read — why it does not run. */
export async function requisitionWorkflow(tx: Tx, id: string) {
  const requisition = await loadRequisition(tx, id)
  const runs = await runsForSubject(tx, 'requisition', requisition.id, requisition.orgId)
  const live = runs.find((r) => r.run.status === 'running') ?? null
  return {
    requisitionId: requisition.id,
    reference: requisition.code,
    /* Null when no chain is deciding this requisition right now — either
     * none was active when it was submitted, it has not been submitted, or
     * the chain it walked has settled. `runs` still holds the history. */
    current: live ? presentRun(live) : null,
    runs: runs.map(presentRun),
    chainProblem: await activeChainProblem(tx, 'requisition', requisition.orgId),
  }
}

export async function requisitionLines(tx: Tx, id: string) {
  const requisition = await loadRequisition(tx, id)
  return { rows: await repo.listRequisitionLines(tx, requisition.id) }
}

/* ═════════════════════════════════════════════════════ purchase orders */

/** Raises a draft purchase order, optionally from an approved requisition
 *  (which is then marked ordered so it cannot be raised twice). */
/** The workshop's calendar day of an instant, as `YYYY-MM-DD`.
 *
 *  In the organization's own time zone (`orgTimeZone`, Asia/Riyadh when none
 *  is configured), not the server's UTC day: an order raised after midnight
 *  in the workshop is raised that day, not the day before. */
function workshopDay(value: Date | string, timeZone: string): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

/** The stored expected delivery date, as the `YYYY-MM-DD` it was written as.
 *
 *  `expected_at` holds a date, written as that date's UTC midnight (see
 *  `createPurchaseOrder`), so it is read back by its UTC day. Reading it in
 *  the organization's zone would move it a day back in any zone west of
 *  Greenwich. */
function storedExpectedDate(value: Date | string | null): string | null {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10)
}

/** Refuses an expected delivery date that falls before the order date.
 *
 *  The order date is the day the order was raised, and for an order already
 *  placed it is the day it was placed with the supplier — whichever the
 *  order itself says — read in the organization's own time zone. An order
 *  cannot be expected to arrive before it existed. */
async function refuseExpectedDateBeforeOrder(
  tx: Tx,
  orgId: string,
  args: {
    expectedDate: string | null | undefined
    /* An order with no date yet is being placed now, so now is its order
     * date. */
    orderedOn: Date | string
    /* The send step says it in the sender's terms (see
     * `checkPurchaseOrderSendDate`); every other step uses the plain rule. */
    rule?: typeof checkPurchaseOrderExpectedDate
  },
): Promise<void> {
  if (!args.expectedDate) return
  const rule = args.rule ?? checkPurchaseOrderExpectedDate
  const failure = rule({
    expectedDate: args.expectedDate,
    orderedOn: workshopDay(args.orderedOn, await orgTimeZone(tx, orgId)),
  })
  if (failure) throw ruleViolated(failure.message, failure.field)
}

export async function createPurchaseOrder(
  tx: Tx,
  principal: Principal,
  input: PurchaseOrderCreate,
  meta: AuditMeta,
): Promise<PurchaseOrderRow> {
  /* A named supplier row must exist in the caller's tenant — RLS makes
   * another tenant's supplier invisible, so this 404s rather than leaks. */
  let supplierName = input.supplierName ?? null
  if (input.supplierId) {
    const supplier = await loadSupplier(tx, input.supplierId)
    supplierName = supplierName ?? supplier.name
  }
  if (!supplierName) throw badRequest('A purchase order needs a supplier.', 'supplierName')

  /* Raising from a requisition: it must be approved and in this tenant, and
   * it is marked ordered so it cannot be raised twice. */
  let requisitionId: string | null = null
  if (input.requisitionId) {
    const requisition = await loadRequisition(tx, input.requisitionId, { forUpdate: true })
    if (requisition.status !== 'approved') {
      throw ruleViolated('A purchase order can only be raised from an approved requisition.', 'requisitionId')
    }
    requisitionId = requisition.id
  }

  /* The order is raised now, so the expected date cannot be before today. */
  await refuseExpectedDateBeforeOrder(tx, principal.orgId, { expectedDate: input.expectedDate, orderedOn: new Date() })

  const totals = purchaseOrderTotals(input.lines)
  const id = ulid()
  const row = await repo.insertPurchaseOrder(tx, {
    id,
    orgId: principal.orgId,
    branchId: principal.branchId,
    code: await nextCode(tx, 'PO'),
    supplierId: input.supplierId ?? null,
    supplierName,
    requisitionId,
    status: 'draft',
    subtotalHalalas: totals.subtotalHalalas,
    taxHalalas: totals.taxHalalas,
    totalHalalas: totals.totalHalalas,
    notes: input.notes ?? null,
    orderedAt: input.place ? NOW : null,
    expectedAt: input.expectedDate ? new Date(`${input.expectedDate}T00:00:00Z`) : null,
    submittedBy: principal.userId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!row) throw notFound('Purchase order')

  await insertPurchaseOrderLines(tx, principal, id, input.lines)

  if (requisitionId) {
    const requisition = await loadRequisition(tx, requisitionId, { forUpdate: true })
    /* Backstop: the approved check above (422 on `requisitionId`) is what
     * a caller meets; this cannot fire for legal data. */
    assertTransition('requisition', requisition.status, 'ordered')
    await updateRow(tx, 'requisition', requisition, {
      status: 'ordered',
      updatedBy: principal.userId,
    })
  }

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'purchase_order',
    entityId: id,
    after: row,
    ...meta,
  })
  return row
}

/** Edits a draft purchase order; new lines replace the old and re-sum it.
 *  An approved order not yet sent may move its expected date alone
 *  (`checkPurchaseOrderAmendment`). */
export async function updatePurchaseOrder(
  tx: Tx,
  principal: Principal,
  id: string,
  input: PurchaseOrderUpdate,
  meta: AuditMeta,
): Promise<PurchaseOrderRow> {
  const before = await loadPurchaseOrder(tx, id)
  const fields = Object.entries(input).flatMap(([field, value]) => (value === undefined ? [] : [field]))
  const notEditable = checkPurchaseOrderAmendment(before.status, fields)
  if (notEditable) throw conflict(notEditable.message)

  const patch: Record<string, unknown> = { updatedBy: principal.userId }
  if (input.supplierId) {
    const supplier = await loadSupplier(tx, input.supplierId)
    patch.supplierId = supplier.id
    patch.supplierName = input.supplierName ?? supplier.name
  } else if (input.supplierName) {
    patch.supplierName = input.supplierName
  }
  if (input.expectedDate !== undefined) {
    /* A draft's order date is the day it was raised, or the day it was
     * placed with the supplier when it already was. An approved order's date
     * is moved so it can still be sent, so it may not already have passed. */
    const approved = before.status === 'approved'
    await refuseExpectedDateBeforeOrder(tx, before.orgId, {
      expectedDate: input.expectedDate,
      orderedOn: approved ? new Date() : (before.orderedAt ?? before.createdAt),
      rule: approved ? checkPurchaseOrderSendDate : checkPurchaseOrderExpectedDate,
    })
    patch.expectedAt = input.expectedDate ? new Date(`${input.expectedDate}T00:00:00Z`) : null
  }
  if (input.notes !== undefined) patch.notes = input.notes
  if (input.lines) {
    const totals = purchaseOrderTotals(input.lines)
    patch.subtotalHalalas = totals.subtotalHalalas
    patch.taxHalalas = totals.taxHalalas
    patch.totalHalalas = totals.totalHalalas
    await repo.deletePurchaseOrderLines(tx, before.id)
    await insertPurchaseOrderLines(tx, principal, before.id, input.lines)
  }

  const after = await updateRow(tx, 'purchaseOrder', before, patch)
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'purchase_order',
    entityId: after.id,
    /* An approved order's one change is its date, recorded as the day itself:
     * the audit writer does not keep a row's timestamps. */
    before:
      before.status === 'approved'
        ? { status: before.status, expectedDate: storedExpectedDate(before.expectedAt) }
        : before,
    after:
      after.status === 'approved'
        ? { status: after.status, expectedDate: storedExpectedDate(after.expectedAt) }
        : after,
    ...meta,
  })
  return after
}

export async function approvePurchaseOrder(
  tx: Tx,
  principal: Principal,
  id: string,
  reason: string | null,
  meta: AuditMeta,
): Promise<PurchaseOrderRow> {
  const before = await loadPurchaseOrder(tx, id, { forUpdate: true })
  /* Approving twice is a 409 with the guard's own words; any other
   * non-draft state is a 422 from the lifecycle table. */
  const notApprovable = checkPurchaseOrderApprovable(before.status)
  if (notApprovable) {
    if (before.status === 'approved') throw conflict(notApprovable.message)
    assertTransition('purchaseOrder', before.status, 'approved', { allowSame: false })
  }

  /* The invariant: a purchase order cannot exceed the approver's ceiling.
   * Ceiling first (against the server-computed total), then segregation of
   * duties — the raiser may not approve. */
  requireApproval(principal, before.totalHalalas, MODULE)
  requireDifferentApprover(principal, before.submittedBy)

  const after = await updateRow(tx, 'purchaseOrder', before, {
    status: 'approved',
    approvedBy: principal.userId,
    approvedAt: NOW,
    updatedBy: principal.userId,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'approve',
    entity: 'purchase_order',
    entityId: after.id,
    before: { status: before.status, totalHalalas: before.totalHalalas },
    after: { status: after.status, approvedBy: after.approvedBy },
    reason,
    ...meta,
  })
  return after
}

/** Sending is the handoff to the supplier: the order is published to the
 *  supplier's portal, which is where the supplier sees it (`0069_portal_scopes`
 *  grants a supplier the orders whose `supplier_id` is theirs, and only those
 *  whose status is sent or later). Until an order is sent, the supplier never
 *  sees it at all.
 *
 *  It is a separate action from the approval: the approval is the control (the
 *  ceiling and the segregation of duties) and must not be bypassed by a
 *  shortcut, while the send is an operational act under `procurement:e`, often
 *  held by someone other than the approver. */
export async function sendPurchaseOrder(
  tx: Tx,
  principal: Principal,
  id: string,
  reason: string | null,
  meta: AuditMeta,
): Promise<PurchaseOrderRow> {
  const before = await loadPurchaseOrder(tx, id, { forUpdate: true })
  /* Sending twice is a 409 with the guard's own words; any other state is a
   * 422 from the lifecycle table — an unapproved order is never sent. */
  const notSendable = checkPurchaseOrderSendable(before.status)
  if (notSendable) {
    if (before.status === 'sent') throw conflict(notSendable.message)
    assertTransition('purchaseOrder', before.status, 'sent', { allowSame: false })
  }

  /* The supplier portal reads `supplier_id`, so an order carrying only a
   * free-text supplier name has no portal audience: sending it would put the
   * order where nobody can see it. Name the supplier first. */
  if (!before.supplierId) {
    throw ruleViolated('Choose a supplier from the directory before sending this order to them.', 'supplierId')
  }

  /* `orderedAt` is when the order was placed with the supplier. An order raised
   * as placed already carries it; one raised as a draft is stamped now.
   *
   *  The order is placed today, so it cannot be expected to have arrived
   *  before today. */
  await refuseExpectedDateBeforeOrder(tx, before.orgId, {
    expectedDate: storedExpectedDate(before.expectedAt),
    orderedOn: before.orderedAt ?? new Date(),
    rule: checkPurchaseOrderSendDate,
  })

  const after = await updateRow(tx, 'purchaseOrder', before, {
    status: 'sent',
    orderedAt: before.orderedAt ?? NOW,
    updatedBy: principal.userId,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'issue',
    entity: 'purchase_order',
    entityId: after.id,
    before: { status: before.status },
    after: { status: after.status, supplierId: after.supplierId },
    reason,
    ...meta,
  })
  return after
}

export interface StockedLine {
  lineId: string
  partSku: string
  partId: string
  qty: number
  onHand: number
}
export interface NotStockedLine {
  lineId: string
  partSku: string | null
  reason: string
}

/** Books a receipt against an order's lines: checks `received ≤ ordered`,
 *  moves stock for the lines that name a part this organization carries,
 *  reports every other line as not stocked, advances the order and posts the
 *  receipt to the ledger. The caller owns idempotency. */
export async function receivePurchaseOrder(
  tx: Tx,
  principal: Principal,
  id: string,
  input: PurchaseOrderReceiveBody,
  meta: AuditMeta,
): Promise<{ order: PurchaseOrderRow; stocked: StockedLine[]; notStocked: NotStockedLine[]; goodsReceipt: GoodsReceipt }> {
  /* Approved, sent and receiving (a further partial receipt, a same-state
   * move) may receive; draft, received and closed are a 422 from the
   * lifecycle table — its sentence says why, where the old "Approve it first"
   * was wrong for an order already received. */
  const order = await loadPurchaseOrder(tx, id, { forUpdate: true })
  assertTransition('purchaseOrder', order.status, 'receiving')

  /* An over-receipt is only allowed when it is explicitly approved AND the
   * caller holds procurement approval authority — never silent (§5b). */
  if (input.overReceiptApproved && !hasPermission(principal, MODULE, 'a')) {
    throw ruleViolated('An over-receipt must be approved by someone who can approve on procurement.')
  }

  /* Lock every line under one SELECT … FOR UPDATE, so the received quantity
   * checked is the quantity written against — two concurrent receipts of the
   * same last unit cannot both pass. */
  const lines = await repo.listPurchaseOrderLines(tx, order.id, { forUpdate: true })
  const byId = new Map(lines.map((line) => [line.id, line]))

  /* One id for this receipt event: the ledger posting's source id and, since
   * C4 (drizzle/0228), the id of the goods receipt (GRN) it writes. */
  const receiptId = ulid()

  /* Where the received goods went. Every line lands in exactly one of
   * these, and both are reported — that is what stops the skip being
   * silent. */
  const stocked: StockedLine[] = []
  const notStocked: NotStockedLine[] = []
  let stockedValueHalalas = 0
  let unstockedValueHalalas = 0
  /* C4: what this receipt's GRN records, line by line. */
  const grnLines: ReceivedLine[] = []

  for (const entry of input.lines) {
    const line = byId.get(entry.lineId)
    if (!line) throw badRequest('That line is not on this purchase order.', 'lineId')
    /* C4: units damaged on arrival are recorded on the GRN and go back to the
     * supplier; only the accepted rest counts toward the order, is stocked and
     * is owed. With no damage this is the receipt as it always was. */
    const damagedQty = entry.damagedQty ?? 0
    const receipt = { lineId: entry.lineId, qty: entry.qty - damagedQty }
    const grnLine: ReceivedLine = {
      purchaseOrderLineId: line.id,
      receivedQty: entry.qty,
      damagedQty,
      binLocation: entry.binLocation ?? null,
      unitCostHalalas: line.unitPriceHalalas,
      partId: null,
    }
    grnLines.push(grnLine)
    if (receipt.qty === 0) continue
    const outcome = checkReceive({
      orderedQty: line.qty,
      receivedQty: line.receivedQty,
      incomingQty: receipt.qty,
    })
    if (outcome.kind === 'invalid') throw ruleViolated(outcome.message, 'qty')
    if (outcome.kind === 'over' && !input.overReceiptApproved) {
      throw ruleViolated(outcome.message, 'qty')
    }
    await repo.setLineReceivedQty(tx, line.id, line.receivedQty + receipt.qty, principal.userId)
    /* Keep the locked snapshot current. A body may name the same line more
     * than once; each entry must be checked against — and added to — what
     * the entries before it received, or 6 + 6 against 10 ordered passes
     * the over-receipt check twice, stocks 12 and records 6. */
    byId.set(line.id, { ...line, receivedQty: line.receivedQty + receipt.qty })

    const lineValue = receipt.qty * line.unitPriceHalalas

    /* DF-004: the receipt now reaches the shelf. The part is located by SKU
     * under the caller's RLS context, so another tenant's part is simply
     * invisible, and locked for update so the on-hand this receipt adds to
     * is the on-hand it writes back — the same discipline the movement
     * endpoint uses. */
    if (!line.partSku) {
      notStocked.push({
        lineId: line.id,
        partSku: null,
        reason: 'This line names no part, so there is nothing to stock.',
      })
      unstockedValueHalalas += lineValue
      continue
    }

    const part = await repo.findPartBySkuForUpdate(tx, line.partSku)

    if (!part) {
      notStocked.push({
        lineId: line.id,
        partSku: line.partSku,
        reason: `No part with SKU ${line.partSku} exists here, so the receipt could not be stocked.`,
      })
      unstockedValueHalalas += lineValue
      continue
    }

    /* The goods land on the shelf of the branch that ordered them (0137),
     * or, for an organization-level order, where a movement that names no
     * branch would put them (`defaultShelf`). No branch at all means the
     * stock is unallocated until someone transfers it. */
    const shelf = order.branchId ?? defaultShelf(principal, part)
    if (shelf) await applyShelf(tx, part.id, shelf, receipt.qty)

    /* D-02: the receipt states what the goods cost — the order line's
     * agreed unit price — so it feeds the part's moving-average cost with
     * the same rule `bookMovement` applies to an inbound movement that
     * states a cost. Without it the part keeps its old (or no) cost and
     * every later issue is valued wrong. The ledger entry for the receipt
     * is posted once, below, at receipt level; `bookMovement` is not
     * called here because it would post a second Dr 1200 / Cr 2000 for the
     * same goods. A line priced at zero states no cost, so it leaves the
     * basis alone rather than averaging free stock in. */
    const costHalalas =
      line.unitPriceHalalas > 0
        ? nextMovingAverageCost({
            onHand: part.onHand,
            costHalalas: part.costHalalas,
            incomingQty: receipt.qty,
            incomingUnitCostHalalas: line.unitPriceHalalas,
          })
        : part.costHalalas

    const movedPart = await repo.setPartStock(tx, part.id, {
      onHand: part.onHand + receipt.qty,
      costHalalas,
      updatedBy: principal.userId,
    })
    if (!movedPart) throw notFound('Part')

    await repo.insertInventoryMovement(tx, {
      id: ulid(),
      orgId: principal.orgId,
      branchId: principal.branchId,
      partId: part.id,
      type: 'in',
      qty: receipt.qty,
      delta: receipt.qty,
      ref: order.code,
      reason: input.reason ?? `Goods receipt against ${order.code}`,
      toBranchId: null,
      stockBranchId: shelf,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })

    stocked.push({
      lineId: line.id,
      partSku: line.partSku,
      partId: part.id,
      qty: receipt.qty,
      onHand: movedPart.onHand,
    })
    grnLine.partId = part.id
    stockedValueHalalas += lineValue
  }

  /* The order's status follows the lines: fully received when every line has
   * met (or, with approval, exceeded) its ordered quantity, otherwise
   * receiving. Re-read under the same lock. */
  const after = await repo.listPurchaseOrderLines(tx, order.id, { sorted: false })
  const goodsReceipt = await recordGoodsReceipt(
    tx,
    principal,
    receiptId,
    { id: order.id, supplierId: order.supplierId, branchId: order.branchId },
    grnLines,
    { photoRefs: input.photoRefs ?? [], note: input.reason ?? null },
    stockHolds(tx, principal, meta),
  )
  const complete = after.every((line) => line.receivedQty >= line.qty)
  const nextStatus = complete ? 'received' : 'receiving'
  /* Backstop against the table; the entry check above already admitted
   * the order, so legal data cannot trip it. */
  assertTransition('purchaseOrder', order.status, nextStatus)
  /* `receivedAt` (BLK-013 wave 2) is the moment the order finished
   * arriving — derived from this transition, never posted — so the
   * lead-time report can read order → receipt. Set once: a later approved
   * over-receipt on a received order does not move it. */
  const updated = await updateRow(tx, 'purchaseOrder', order, {
    status: nextStatus,
    ...(complete && !order.receivedAt ? { receivedAt: NOW } : {}),
    updatedBy: principal.userId,
  })

  /* DF-001: a receipt is the moment the organization owes the supplier, so
   * the ledger hears about it here. Dr inventory for what reached the
   * shelf; Dr operating expenses for what did not, because a purchase that
   * is not carried as stock is consumed when it arrives; Cr accounts
   * payable for the whole invoiced value either way.
   *
   * Expensing the unstocked remainder is an accounting *policy*, not a
   * derivation — it is the standard default, and it is stated here rather
   * than buried so that a finance owner can disagree with it knowingly.
   * VAT is deliberately absent: the PO total carries it, but the input-tax
   * claim belongs to the supplier's tax invoice, which this system does not
   * yet capture. */
  /* No `alreadyPosted` check here: `receiptId` is minted above, so it could
   * not already be posted. What prevents a retried receipt from posting
   * twice is the `Idempotency-Key` the route requires — a replay returns the
   * stored response without re-entering this function at all. */
  const receiptValue = stockedValueHalalas + unstockedValueHalalas
  if (receiptValue > 0) {
    /* F1-05: the vendor's partner id, and its own payable account (else
     * the default payable), so a bill that clears this accrual and its
     * payment move the same account. */
    const receivedOn = await orgDay(tx, order.orgId)
    const counterparty = await supplierDocumentPosting(tx, order.orgId, order.supplierId, receivedOn, receivedOn)
    await postJournalEntry(tx, principal, {
      journal: 'BILL',
      entryDate: receivedOn,
      ref: order.code,
      narration: `Goods received against ${order.code}`,
      source: 'goods_receipt',
      sourceId: receiptId,
      /* A plain entry (Odoo books the receipt as a stock move, not a bill).
       * An order with a free-text supplier has no partner. The accrued
       * payable matures when the bill arrives, so it carries the receipt
       * date. */
      partnerId: counterparty.partnerId,
      lines: [
        { role: 'inventory', debitHalalas: stockedValueHalalas, name: `Receipt ${order.code}` },
        { role: 'expense', debitHalalas: unstockedValueHalalas, name: `Receipt ${order.code}` },
        {
          ...counterparty.payable,
          creditHalalas: receiptValue,
          partnerId: counterparty.partnerId,
          name: `Receipt ${order.code}`,
          dateMaturity: receivedOn,
        },
      ],
    })
  }

  await writeAudit(tx, {
    actor: principal,
    action: 'receive',
    entity: 'purchase_order',
    entityId: order.id,
    before: { status: order.status },
    after: {
      status: updated.status,
      received: input.lines.map((line: (typeof input.lines)[number]) => ({
        lineId: line.lineId,
        qty: line.qty,
        damagedQty: line.damagedQty ?? 0,
      })),
      overReceiptApproved: input.overReceiptApproved ?? false,
      /* Both outcomes on the audit row, not just the happy one: "which of
       * these actually reached the shelf" has to be answerable afterwards
       * from the log alone. */
      stocked,
      notStocked,
    },
    reason: input.reason ?? null,
    ...meta,
  })

  return { order: updated, stocked, notStocked, goodsReceipt }
}

/** An order's lines as the receiving screen reads them, with each line total. */
export async function purchaseOrderLines(tx: Tx, id: string) {
  const order = await loadPurchaseOrder(tx, id)
  const rows = await repo.listPurchaseOrderLines(tx, order.id)
  return {
    rows: rows.map((line) => ({
      _id: line.id,
      partSku: line.partSku,
      description: line.description,
      descriptionAr: line.descriptionAr,
      qty: line.qty,
      receivedQty: line.receivedQty,
      unitPriceHalalas: line.unitPriceHalalas,
      lineTotalHalalas: line.qty * line.unitPriceHalalas,
      sort: line.sort,
    })),
  }
}
