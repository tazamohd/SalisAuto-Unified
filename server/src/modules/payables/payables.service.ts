/** Accounts payable: the rules for supplier bills and the payments against
 *  them (BLK-013, Batch 4 pack S).
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `payables.repository.ts`.
 *
 *  The postings (normative in docs/21_DOMAIN_DOCUMENTATION/
 *  CHART_OF_ACCOUNTS_MAPPING.md), each in the transaction that moves the
 *  status and after its version-checked update, so a failed posting rolls the
 *  transition back:
 *
 *   - post: Dr expense account (net − accrual cleared), Dr 1400 input VAT /
 *     Cr 2000 accounts payable (VAT + net − accrual cleared). Dated the bill
 *     date — the supplier's tax point.
 *   - pay:  Dr 2000 / Cr 1000 for the amount, dated the paid-on date.
 *   - void of a posted bill: the exact mirror of the posting, read back from
 *     the ledger, dated today.
 *
 *  The goods-receipt accrual. `POST /procurement/purchase-orders/:id/receive`
 *  already credits 2000 with the received NET value (Dr 1200/6000). A bill for
 *  those goods must therefore not credit 2000 for that net again. A bill linked
 *  to the order CLEARS up to the received value not yet claimed by another
 *  live posted bill on the same order — measured under the order's row lock —
 *  and credits 2000 only for its VAT and any remainder. A bill whose net
 *  exceeds what is left to clear is refused (tolerance 0): a freight or other
 *  extra charge is a separate bill with no purchase order. There is no
 *  separate GRNI account; see the mapping doc's known gaps.
 *
 *  Authority. Posting and voiding a posted bill are `accounting:a` under the
 *  role's ceiling on the gross; posting also refuses the person who recorded
 *  the bill (segregation of duties) — ceiling first, then SOD, the order
 *  expenses and claims use. Paying is under the `approvals` ceiling on the
 *  bill's CUMULATIVE paid total (paid so far + this payment), so a payout
 *  cannot be split under the ceiling — the credit-note refund rule.
 *
 *  Lock order: supplier bill → purchase order → chart_of_accounts (inside
 *  postJournalEntry) → the JE document sequence. The receive route takes
 *  purchase order → purchase_order_lines → parts → chart → sequence, so the two
 *  meet only in the same direction and cannot deadlock. */
import { ulid } from 'ulid'
import { formatSar, type SupplierBillPaymentCreate, type SupplierBillVoid } from '@salis/contract'
import { checkBillPaidOn, checkBillPayment } from '@salis/contract/rules'
import { documentPayable, partnerFor, partnerIdFor, supplierDocumentPosting } from '../../accounting/accounts'
import { postOnce, postedEntryIdOf } from '../../accounting/posting'
import { recordAccountPayment } from '../../accounting/account-payments'
import { syncPaymentState } from '../../accounting/document-postings'
import { matchLineAgainstEntries } from '../../accounting/reconcile'
import { writeAudit } from '../../audit/audit'
import { nextDocumentCode } from '../../db/document-sequences'
import { orgDay } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { conflict, forbidden, notFound, ruleViolated, versionConflict } from '../../http/errors'
import { requireApproval, requireDifferentApprover, requirePermission } from '../../security/permissions'
import { WRITERS, assertTransition } from '../../writers/writers'
import * as repo from './payables.repository'
import type { BillInsert, BillPaymentRecord, BillRecord, PurchaseOrderLineSummary, PurchaseOrderSummary } from './payables.repository'

export type { BillPaymentRecord, BillRecord, PurchaseOrderLineSummary, PurchaseOrderSummary } from './payables.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

const MODULE = 'accounting'
/** The ceiling a supplier payment is held under — the same one customer
 *  refunds use, so every money-out action answers to one limit per role. */
const PAY_APPROVAL_MODULE = 'approvals'

/** The statuses in which a bill is on the books: posted, and not voided. */
const POSTED_STATUSES = ['posted', 'partially_paid', 'paid'] as const

/** The supplier-bill writer: its create/update schemas and `toColumns`. */
export function billWriter() {
  const found = WRITERS.supplierBills
  if (!found) throw new Error('writer "supplierBills" is not registered')
  return found
}

/** Today in Riyadh, `YYYY-MM-DD`: the latest day a supplier payment may be
 *  dated. The Accounts Payable pay form bounds its date by the same day. */
export function riyadhToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Riyadh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

/** By id or by code (`BILL-2026-0001`), live rows only, in the caller's tenant
 *  — RLS makes another organization's bill a 404, never a 403. */
export async function loadBill(tx: Tx, ref: string, options: { forUpdate?: boolean } = {}): Promise<BillRecord> {
  const row = await repo.findBill(tx, ref, options.forUpdate ?? false)
  if (!row) throw notFound('Supplier bill')
  return row
}

const EDITED_BY_POSTER = {
  en: 'The person who edited this bill cannot also post it.',
  ar: 'لا يمكن لمن عدّل هذه الفاتورة أن يرحّلها أيضًا. يجب أن يرحّلها شخص آخر.',
}

/** Refuses the post when `principal` ever edited this draft. The recorder and
 *  last-editor columns are checked by the caller; this is the audit-trail half
 *  that sees an edit a later edit overwrote. 403 forbidden, the status
 *  `requireDifferentApprover` uses for the same control. `audit_log` is FORCE
 *  RLS, org-scoped: the read cannot see another tenant's rows. */
async function requireNotAnEditor(tx: Tx, principal: Principal, billId: string): Promise<void> {
  if (await repo.hasEditedBill(tx, billId, principal.userId)) {
    throw forbidden(EDITED_BY_POSTER.en, EDITED_BY_POSTER)
  }
}

/** The drafts `principal` may not post because it authored their figures. The
 *  read side of the checks in `postBill`, so a screen can say so beforehand;
 *  `postBill` still decides. */
export async function draftsAuthoredByCaller(tx: Tx, principal: Principal): Promise<string[]> {
  return repo.draftIdsAuthoredBy(tx, principal.userId)
}

/* ------------------------------------------------------------ create / edit */

/** Records a draft bill from the writer's validated input. */
export async function createBill(
  tx: Tx,
  principal: Principal,
  input: Record<string, unknown>,
  meta: AuditMeta,
): Promise<BillRecord> {
  const columns = await billWriter().toColumns(input, { tx, principal }, null)
  const id = ulid()
  const row = await repo.insertBill(tx, {
    ...(columns as Record<string, never>),
    id,
    orgId: principal.orgId,
    branchId: principal.branchId,
    code: await nextDocumentCode(tx, 'BILL', { yearly: true }),
    status: 'draft',
    paidHalalas: 0,
    accrualClearedHalalas: 0,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  } as BillInsert)
  if (!row) throw notFound('Supplier bill')
  await writeAudit(tx, { actor: principal, action: 'create', entity: 'supplier_bill', entityId: id, after: row, ...meta })
  return row
}

/** Edits a draft. `claimedVersion` is the caller's optimistic-concurrency
 *  claim, null when it made none. */
export async function updateBill(
  tx: Tx,
  principal: Principal,
  ref: string,
  input: Record<string, unknown>,
  claimedVersion: number | null,
  meta: AuditMeta,
): Promise<BillRecord> {
  const before = await loadBill(tx, ref, { forUpdate: true })
  if (claimedVersion !== null && claimedVersion !== before.version) throw versionConflict()
  const columns = await billWriter().toColumns(input, { tx, principal }, before as unknown as Record<string, unknown>)
  const after = await repo.updateBillAtVersion(tx, before.id, before.version, {
    ...(columns as Record<string, never>),
    updatedBy: principal.userId,
  })
  if (!after) throw versionConflict()
  await writeAudit(tx, {
    actor: principal,
    action: 'update',
    entity: 'supplier_bill',
    entityId: after.id,
    before,
    after,
    ...meta,
  })
  return after
}

/* -------------------------------------------------------------------- post */

/** draft → posted, with the journal entry. */
export async function postBill(tx: Tx, principal: Principal, ref: string, meta: AuditMeta): Promise<BillRecord> {
  /* FOR UPDATE: two concurrent posts serialise here, and the second sees
   * `posted` and gets 409 — the primary guard against a double posting;
   * postOnce's (source, sourceId) check is the belt. */
  const before = await loadBill(tx, ref, { forUpdate: true })
  if ((POSTED_STATUSES as readonly string[]).includes(before.status)) {
    throw conflict('This bill has already been posted.')
  }
  assertTransition('supplierBill', before.status, 'posted', { allowSame: false })

  /* Ceiling first, then segregation of duties — the order expenses and
   * claims use. Both before any write. */
  requireApproval(principal, before.grossHalalas, MODULE)
  /* Segregation of duties covers everyone who AUTHORED the figures, not
   * only the recorder. A draft's PATCH rewrites every money field — net,
   * VAT, supplier, expense account, PO link — so a colleague who edits a
   * placeholder draft and then posts it has written and approved the same
   * liability. Three checks, cheapest first: the recorder column, the
   * last-editor column (stamped by every PATCH), and the audit trail,
   * which catches an editor whose change was later overwritten by someone
   * else's (A records, B edits the figures, A touches a note, B posts —
   * `updatedBy` is A again, but B's `update` row is still in the log).
   * The audit row is written in the same transaction as the edit, so the
   * log cannot lag the bill. */
  requireDifferentApprover(principal, before.createdBy)
  requireDifferentApprover(principal, before.updatedBy)
  await requireNotAnEditor(tx, principal, before.id)

  /* How much of the net the linked order's goods receipts already put in
   * 2000. Measured under the order's row lock (the receive route takes the
   * same lock), so a concurrent receipt or a second bill's posting on the
   * same order is serialised, and the second bill sees the first's
   * clearance. */
  let cleared = 0
  let poCode: string | null = null
  if (before.purchaseOrderId) {
    const po = await repo.lockPurchaseOrder(tx, before.purchaseOrderId)
    if (!po) {
      throw ruleViolated('The purchase order this bill is linked to no longer exists.', 'purchaseOrderId')
    }
    poCode = po.code
    const available =
      (await repo.receivedValueOfOrder(tx, po.id)) - (await repo.accrualClearedByOtherBills(tx, po.id, before.id))
    if (before.netHalalas > available) {
      throw ruleViolated(
        `${before.code} is for ${formatSar(before.netHalalas)} net, but only ${formatSar(Math.max(available, 0))} received against ${po.code} is not yet billed. Record freight or other extra charges as a separate bill with no purchase order.`,
        'netHalalas',
      )
    }
    cleared = before.netHalalas
  }

  const after = await repo.updateBillAtVersion(tx, before.id, before.version, {
    status: 'posted',
    postedAt: new Date(),
    postedBy: principal.userId,
    accrualClearedHalalas: cleared,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This bill changed since you loaded it.')

  /* Dr the expense for the part of the net no receipt accrued, Dr input
   * VAT for the supplier's VAT, Cr payables for both. A linked bill fully
   * cleared by its receipts with no VAT moves nothing, and postOnce posts
   * nothing for it: its 2000 credit already exists. */
  const expensed = after.netHalalas - cleared
  /* F1-05: the vendor's partner — its id, its own payable account (else
   * the default payable), and the due date from its payment term (else
   * the bill's own due date). */
  const counterparty = await supplierDocumentPosting(tx, after.orgId, after.supplierId, after.billDate, after.dueDate)
  await postOnce(tx, principal, {
    journal: 'BILL',
    entryDate: after.billDate,
    ref: after.code,
    narration: `Supplier bill ${after.code} (${after.supplierName} ${after.supplierBillNumber})${poCode ? ` against ${poCode}` : ''}`,
    source: 'supplier_bill',
    sourceId: after.id,
    moveType: 'in_invoice',
    partnerId: counterparty.partnerId,
    invoiceDate: after.billDate,
    invoiceDateDue: counterparty.dueDate,
    /* The whole bill is what the supplier is owed, even when receipts
     * already accrued part of it on an earlier entry (`cleared`): this
     * entry's payable line carries only the rest, but the payment route
     * settles the full total. */
    residualHalalas: after.netHalalas + after.vatHalalas,
    lines: [
      /* The account the person chose on the bill — data, not a literal. */
      { accountCode: after.expenseAccountCode, debitHalalas: expensed, name: `Bill ${after.code}` },
      { role: 'inputVat', debitHalalas: after.vatHalalas, name: 'VAT' },
      {
        ...counterparty.payable,
        creditHalalas: after.vatHalalas + expensed,
        partnerId: counterparty.partnerId,
        name: `Bill ${after.code}`,
        dateMaturity: counterparty.dueDate,
      },
    ],
  })

  await writeAudit(tx, {
    actor: principal,
    action: 'post',
    entity: 'supplier_bill',
    entityId: after.id,
    before: { status: before.status },
    after: { status: after.status, accrualClearedHalalas: cleared },
    reason: `supplier bill ${after.code} posted`,
    ...meta,
  })
  return after
}

/* --------------------------------------------------------------------- pay */

/** Records a payment against a posted bill: → partially_paid | paid. */
export async function payBill(
  tx: Tx,
  principal: Principal,
  ref: string,
  input: SupplierBillPaymentCreate,
  meta: AuditMeta,
): Promise<{ payment: BillPaymentRecord; bill: BillRecord }> {
  const bill = await loadBill(tx, ref, { forUpdate: true })
  if (bill.status === 'paid') throw conflict('This bill has already been paid.')
  if (bill.status !== 'posted' && bill.status !== 'partially_paid') {
    /* A draft (not yet on the books) or a void bill: the lifecycle table's
     * 422 says which. */
    assertTransition('supplierBill', bill.status, 'paid', { allowSame: false })
  }

  const remaining = bill.grossHalalas - bill.paidHalalas
  const amount = input.amountHalalas ?? remaining
  const failure = checkBillPayment({
    grossHalalas: bill.grossHalalas,
    paidHalalas: bill.paidHalalas,
    amountHalalas: amount,
  })
  if (failure) throw ruleViolated(failure.message, failure.field)

  /* Money out, under the ceiling on the bill's RUNNING paid total, read
   * under the bill lock: several sub-ceiling payments cannot settle a bill
   * the role could not have paid in one. Above it, 403 approval_required
   * and nothing is written. */
  requireApproval(principal, bill.paidHalalas + amount, PAY_APPROVAL_MODULE)

  const paid = bill.paidHalalas + amount
  const next = paid === bill.grossHalalas ? 'paid' : 'partially_paid'
  assertTransition('supplierBill', bill.status, next)

  /* ── a6-defects/minors ──
   * The paid-on date is bounded by the bill's own date and today, both
   * inclusive, checked under the bill lock before anything is written (422
   * rule_violated, field `paidOn`). "Today" is the Riyadh calendar date, the
   * day the pay form bounds its date by, and the default is that date too: a
   * UTC default would be yesterday between midnight and 03:00 in Riyadh, and
   * would refuse a same-day bill paid in that window. Riyadh's date is never behind UTC's,
   * so nothing the old UTC default accepted is refused. */
  const today = riyadhToday()
  const paidOn = input.paidOn ?? today
  const dateFailure = checkBillPaidOn({ paidOn, billDate: String(bill.billDate), today })
  if (dateFailure) throw ruleViolated(dateFailure.message, dateFailure.field)
  /* ── end ── */
  const payment = await repo.insertBillPayment(tx, {
    id: ulid(),
    orgId: principal.orgId,
    /* The bill's branch, not the caller's: the payment belongs with the
     * document it settles, and r_branch shows both or neither. */
    branchId: bill.branchId,
    supplierBillId: bill.id,
    paidOn,
    method: input.method,
    reference: input.reference ?? null,
    amountHalalas: amount,
    note: input.note ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!payment) throw notFound('Payment')

  const after = await repo.updateBillAtVersion(tx, bill.id, bill.version, {
    paidHalalas: paid,
    status: next,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This bill changed since you loaded it.')

  /* Settles the payable. No `alreadyPosted` guard: the payment id was
   * minted above and cannot already be posted; a retried request is
   * stopped by the required Idempotency-Key before it gets here.
   * F1-07: an outbound `account_payments` row through the tender's
   * payment method line — the cash journal's own account for cash,
   * outstanding payments for a transfer or cheque from the bank. */
  /* F1-05: debits the payable the bill's own entry credited. */
  const payable = await documentPayable(tx, bill.orgId, bill.supplierId, 'supplier_bill', bill.id)
  const partner = await partnerFor(tx, { orgId: bill.orgId, supplierId: bill.supplierId })
  const recorded = await recordAccountPayment(tx, principal, {
    paymentType: 'outbound',
    partnerType: 'supplier',
    partnerRowId: partner?.id ?? null,
    linePartnerId: partner?.id ?? bill.supplierId,
    method: input.method,
    amountHalalas: amount,
    paymentDate: paidOn,
    memo: input.note ?? null,
    reference: input.reference ?? null,
    counterpart: payable,
    posting: {
      source: 'supplier_bill_payment',
      sourceId: payment.id,
      ref: bill.code,
      narration: `Payment to ${bill.supplierName} against ${bill.code}`,
      name: `Payment ${bill.code}`,
    },
    source: 'supplier_bill_payment',
    sourceId: payment.id,
  })
  await matchBillPayment(tx, principal, bill, recorded.counterpartLineId)
  await syncPaymentState(tx, 'supplier_bill', bill.id, {
    totalHalalas: after.grossHalalas,
    paidHalalas: after.paidHalalas,
    creditAppliedHalalas: 0,
  })

  await writeAudit(tx, {
    actor: principal,
    action: 'pay',
    entity: 'supplier_bill',
    entityId: bill.id,
    before: { status: bill.status, paidHalalas: bill.paidHalalas },
    after: { status: after.status, paidHalalas: after.paidHalalas, paymentId: payment.id },
    reason: input.note ?? null,
    ...meta,
  })
  return { payment, bill: after }
}

/** The bill's live payments, oldest first. */
export async function billPayments(tx: Tx, ref: string): Promise<BillPaymentRecord[]> {
  const bill = await loadBill(tx, ref)
  return repo.listBillPayments(tx, bill.id)
}

/** Matches a bill payment's payable line (finance F1-07): first against the
 *  bill's own payable line, then — for a bill on a purchase order, whose net
 *  its goods receipts accrued to payables — against those receipts' payable
 *  lines, oldest first. */
export async function matchBillPayment(
  tx: Tx,
  principal: Principal,
  bill: BillRecord,
  paymentLineId: string,
): Promise<void> {
  const billEntryId = await postedEntryIdOf(tx, 'supplier_bill', bill.id)
  if (billEntryId) await matchLineAgainstEntries(tx, principal, paymentLineId, [billEntryId])
  if (!bill.purchaseOrderId || bill.accrualClearedHalalas <= 0) return
  const poCode = await repo.findPurchaseOrderCode(tx, bill.purchaseOrderId)
  if (!poCode) return
  const receipts = await repo.goodsReceiptEntryIds(tx, bill.orgId, poCode)
  if (receipts.length) await matchLineAgainstEntries(tx, principal, paymentLineId, receipts)
}

/* ------------------------------------------------------------------- lines */

/** The purchase order behind a bill and its lines. A supplier bill has no
 *  lines of its own (the route says why); `order` is null for a bill with no
 *  order, or one whose order was removed after the bill was linked. */
export async function billOrderLines(
  tx: Tx,
  ref: string,
): Promise<{ order: PurchaseOrderSummary | null; lines: PurchaseOrderLineSummary[] }> {
  const bill = await loadBill(tx, ref)
  if (!bill.purchaseOrderId) return { order: null, lines: [] }
  const order = await repo.findPurchaseOrderSummary(tx, bill.purchaseOrderId)
  if (!order) return { order: null, lines: [] }
  return { order, lines: await repo.listPurchaseOrderLines(tx, order.id) }
}

/* -------------------------------------------------------------------- void */

/** draft | posted → void. Needs `accounting:e` for a draft; a posted bill
 *  needs `accounting:a` under the ceiling on its gross, and its posting is
 *  mirrored. */
export async function voidBill(
  tx: Tx,
  principal: Principal,
  ref: string,
  input: SupplierBillVoid,
  meta: AuditMeta,
): Promise<BillRecord> {
  const before = await loadBill(tx, ref, { forUpdate: true })
  if (before.status === 'void') throw conflict('This bill has already been voided.')
  /* partially_paid and paid list no `void`: money has moved against them. */
  assertTransition('supplierBill', before.status, 'void', { allowSame: false })

  const wasPosted = before.status === 'posted'
  if (wasPosted) {
    /* Un-recognising a liability is an authorisation, under the same
     * ceiling as recognising it was. */
    requirePermission(principal, MODULE, 'a')
    requireApproval(principal, before.grossHalalas, MODULE)
  } else {
    requirePermission(principal, MODULE, 'e')
  }

  const after = await repo.updateBillAtVersion(tx, before.id, before.version, {
    status: 'void',
    voidedAt: new Date(),
    voidedBy: principal.userId,
    voidReason: input.reason,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This bill changed since you loaded it.')

  if (wasPosted) {
    /* The exact mirror of what was posted, read back from the ledger
     * rather than recomputed — so the reversal is right even if the rule
     * that produced the original ever changes. A cleared accrual returns
     * to 2000 (the void bill drops out of the order's Σ, so its receipts
     * are available to the next bill), the input VAT leaves 1400. A bill
     * whose posting moved nothing has nothing to mirror, and postOnce
     * posts nothing. */
    const posted = await repo.postedBillLines(tx, before.id)
    const voidedOn = await orgDay(tx, after.orgId)
    await postOnce(tx, principal, {
      journal: 'BILL',
      entryDate: voidedOn,
      ref: after.code,
      narration: `Supplier bill ${after.code} voided: ${input.reason}`,
      source: 'supplier_bill_void',
      sourceId: after.id,
      /* F1-04: a vendor credit note naming the bill's own entry as the one
       * it reverses; its lines keep the original's partner. */
      moveType: 'in_refund',
      partnerId: await partnerIdFor(tx, { orgId: after.orgId, supplierId: after.supplierId }),
      invoiceDate: voidedOn,
      invoiceDateDue: voidedOn,
      reversedEntryId: await postedEntryIdOf(tx, 'supplier_bill', before.id),
      lines: posted.map((line) => ({
        accountId: line.accountId,
        debitHalalas: line.creditHalalas,
        creditHalalas: line.debitHalalas,
        partnerId: line.partnerId,
        name: `Void ${after.code}`,
        dateMaturity: line.dateMaturity,
      })),
    })
  }

  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'supplier_bill',
    entityId: after.id,
    before: { status: before.status },
    after: { status: after.status },
    reason: `voided: ${input.reason}`,
    ...meta,
  })
  return after
}

/* ----------------------------------------------------------------- summary */

/** Open-bill totals and aging as of `asOf`. "Open" is posted or partially
 *  paid; a draft is not yet owed and a paid or void bill no longer is. The
 *  balance is gross − paid. These are BILLS outstanding, not the 2000 ledger
 *  balance, which also carries receipts not yet billed and approved
 *  expenses. With no `asOf` it is taken on the organization's own day, as the
 *  aging report is: Accounts Payable shows the two together. */
export async function payablesSummary(tx: Tx, orgId: string, asOfDay?: string) {
  const asOf = asOfDay ?? (await orgDay(tx, orgId))
  return {
    asOf,
    totals: await repo.payablesTotals(tx, asOf),
    byBucket: await repo.payablesByBucket(tx, asOf),
  }
}
