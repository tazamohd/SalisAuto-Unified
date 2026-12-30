/** Invoices and credit notes: the rules.
 *
 *  Everything financial is decided here. The client sends line descriptions,
 *  quantities and net unit prices; the subtotal, the VAT and the total are
 *  computed server-side from those, and an issued invoice becomes immutable.
 *  An issued invoice is never edited, it is credited: a credit note's VAT and
 *  ledger reversal are derived from the invoice's own figures.
 *
 *  Layers: HTTP (parsing, permissions, idempotency, presenting) stays in
 *  `routes/invoices.ts`; every query is in `invoices.repository.ts`. Each use
 *  case runs inside the caller's `withTenant()` transaction. What a route file
 *  owns — moving a job card along the workshop flow — comes in through the
 *  `JobFlow` port, so this layer never imports a route.
 *
 *  Lock order (see `db/document-sequences.ts`): invoice FOR UPDATE → credit
 *  note FOR UPDATE → INV-CHAIN → chart_of_accounts → JE sequence.
 */
import { ulid } from 'ulid'
import {
  INVOICE_CREDITABLE_STATUSES,
  INVOICE_JOB_RELEASED_STATUSES,
  QTY_SCALE,
  type CreditNoteRefundCreate,
  type InvoiceKind,
} from '@salis/contract'
import type { BuyerAddress, InvoiceCreate, InvoiceUpdate, CreditNoteCreate } from '@salis/contract'
import {
  applyCreditToInvoice,
  checkCreditQuantity,
  checkInvoiceDueDate,
  checkInvoiceable,
  checkPayment,
  checkRefund,
  computeCreditNoteTotals,
  computeInvoiceTotals,
  creditFromGross,
  defaultKind,
  greaterDiscountHalalas,
  profileOfKind,
  quantityToMilli,
} from '@salis/contract/rules'
import { alreadyPosted, postJournalEntry, postedEntryIdOf } from '../../accounting/posting'
import { recordAccountPayment } from '../../accounting/account-payments'
import { matchLineAgainstEntries } from '../../accounting/reconcile'
import {
  documentIncomeLines,
  invoiceLinesForPosting,
  moveFactOf,
  moveFactsOf,
  syncPaymentState,
  type MoveFacts,
} from '../../accounting/document-postings'
import { inheritedLineTaxIds, prepareDocumentLines, resolveLineTaxIds } from '../../accounting/taxes'
import { customerDocumentPosting, documentReceivable, partnerFor } from '../../accounting/accounts'
import { applyCreditNoteEffects } from '../../accounting/credit-effects'
import { writeAudit } from '../../audit/audit'
import { advanceInvoiceChain, lockChain, nextDocumentCode } from '../../db/document-sequences'
import { orgDay } from '../../db/org-timezone'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, notFound, ruleViolated, type ApiError } from '../../http/errors'
import { requireApproval } from '../../security/permissions'
import { sarString } from '../../present'
import { assertTransition } from '../../writers/writers'
import { resolvePayerForBilling } from '../../vehicle-parties'
import { returnedPartLineIds } from '../../services/jobcore/returned-parts'
import { assertFleetContractUsable } from '../fleets/fleets.service'
import { accrueForInvoice } from '../commissions/commissions.service'
import { pihOf, v1Hash } from '../../zatca/chain'
import { ZatcaService, creditNoteDocument, invoiceDocument, profileFor } from '../../zatca/service'
import { ZatcaTotalsError } from '../../zatca/ubl'
import { QrValueTooLong } from '../../zatca/xades'
import { resolveBuyer } from './invoice-buyer.service'
import * as repo from './invoices.repository'
import type {
  CreditNoteLineRecord,
  CreditNoteListQuery,
  CreditNoteRecord,
  CreditNoteRefundRecord,
  EstimateRow,
  InvoiceInsert,
  InvoiceLineRecord,
  InvoiceRow,
  PaymentRecord,
  ReceiptRecord,
} from './invoices.repository'

export type {
  CreditNoteLineRecord,
  CreditNoteListQuery,
  CreditNoteRecord,
  CreditNoteRefundRecord,
  InvoiceLineRecord,
  InvoiceRow,
  PaymentRecord,
  ReceiptRecord,
} from './invoices.repository'
export { CREDIT_NOTE_SORTS, type CreditNoteSort } from './invoices.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

/** The workshop flow, as a route owns it: issuing a card's invoice moves the
 *  card on from delivery, and paying it in full closes it if it is signed off.
 *  Passed in by the route, so this module does not import a route file. */
export interface JobFlow {
  invoiceIssued(tx: Tx, principal: Principal, jobCardId: string | null, meta: AuditMeta): Promise<unknown>
  invoicePaid(tx: Tx, principal: Principal, jobCardId: string | null, meta: AuditMeta): Promise<unknown>
}

/* ================================================================ loading */

export async function loadInvoice(tx: Tx, ref: string, options: { forUpdate?: boolean } = {}): Promise<InvoiceRow> {
  const row = await repo.findInvoice(tx, ref, options.forUpdate ?? false)
  if (!row) throw notFound('Invoice')
  return row
}

export async function loadCreditNote(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<CreditNoteRecord> {
  const row = await repo.findCreditNote(tx, ref, options.forUpdate ?? false)
  if (!row) throw notFound('Credit note')
  return row
}

/** Issue and refund take the invoice lock BEFORE the credit note's, the same
 *  order everywhere, so two of them on one invoice queue instead of
 *  deadlocking. The unlocked first read only finds the invoice id. */
export async function lockCreditNoteAndInvoice(
  tx: Tx,
  ref: string,
): Promise<{ invoice: InvoiceRow; cn: CreditNoteRecord }> {
  const head = await loadCreditNote(tx, ref)
  if (!head.invoiceId) {
    /* A debit-note reversal is served by routes/debit-notes.ts; reaching an
     * invoice-only path with one is a routing bug, not a request error. */
    throw new Error(`credit note ${head.code} reverses a debit note, not an invoice`)
  }
  const invoice = await loadInvoice(tx, head.invoiceId, { forUpdate: true })
  const cn = await loadCreditNote(tx, head.id, { forUpdate: true })
  return { invoice, cn }
}

export const creditNoteLinesOf = repo.listCreditNoteLines
export const creditNoteRefundsOf = repo.listCreditNoteRefunds

/** Whether the credit note `ref` (id or code) reverses a debit note. */
export async function reversesDebitNote(tx: Tx, ref: string): Promise<boolean> {
  return Boolean(await repo.findCreditNoteDebitNoteId(tx, ref))
}

/** The next `INV-YYYY-NNNN` / `RCP-YYYY-NNNN` / `CN-YYYY-NNNN`, unique within the
 *  organization: the org's `document_sequences` counter for (prefix, UTC year),
 *  advanced in this same transaction (`src/db/document-sequences.ts`). It used
 *  to be `count(*) + 1` under RLS, which reissued another branch's numbers. */
export async function nextCode(tx: Tx, prefix: 'INV' | 'RCP' | 'CN'): Promise<string> {
  return nextDocumentCode(tx, prefix, { yearly: true })
}

/* ============================================================== invoices */

/** DF-002 / DEF-007: an invoice may only be raised against a job card that
 *  has reached delivery (`checkInvoiceable`). Shared by both ways of linking
 *  an invoice to a job, so neither can drift from the other. The card is read
 *  under the caller's RLS context, so another tenant's (or a deleted) card is
 *  the same 400 as a card that never existed. */
async function assertJobInvoiceable(tx: Tx, jobCardId: string): Promise<{ branchId: string | null }> {
  const job = await repo.findJobStage(tx, jobCardId)
  if (!job) throw badRequest('That job card does not exist.', 'jobCardId')
  const stageFailure = checkInvoiceable({ stage: job.stage as never, status: job.status })
  if (stageFailure) throw ruleViolated(stageFailure.message, 'jobCardId')
  return job
}

/** The branch a new invoice belongs to: the one that did the work, which is
 *  the job card's, else the estimate's. Only when neither names one does it take
 *  the branch of whoever writes it. It decides whose card account is paid, so an
 *  invoice typed at head office must not carry head office's branch. */
const branchOfWork = (
  principal: Principal,
  job: { branchId: string | null } | undefined,
  estimate: { branchId: string | null } | undefined,
): string | null => job?.branchId ?? estimate?.branchId ?? principal.branchId

/** One live invoice per job card (`drizzle/0184`). Shared by the two ways of
 *  linking an invoice to a job, like `assertJobInvoiceable`.
 *
 *  A job card is held by any invoice that is not soft-deleted and not in a
 *  status that releases it (`INVOICE_JOB_RELEASED_STATUSES`: cancelled,
 *  credited). A legacy duplicate the index leaves out counts here: it bills the
 *  job until it is credited, whatever became of the invoice it repeats. A draft holds it
 *  too — two drafts for one job is how a job came to be billed twice. The
 *  refusal names the invoice that holds the job, so the user can open it
 *  instead of guessing; to bill the job differently, cancel that draft, or
 *  credit that issued invoice in full, first.
 *
 *  This is the friendly half. The partial unique index
 *  `invoices_org_job_card_id_idx` is what decides two requests that race past
 *  this read; the loser gets the 409 `app.ts` maps a unique violation to. The
 *  read runs under the caller's RLS context, so an invoice in a branch the
 *  caller cannot see is not found here — the index still sees it and refuses
 *  the insert with that same generic 409, which names no invoice. */
async function assertJobNotInvoiced(tx: Tx, jobCardId: string): Promise<void> {
  const holder = await repo.findJobCardHolder(tx, jobCardId, INVOICE_JOB_RELEASED_STATUSES)
  if (holder) {
    const en = `This job card is already billed by invoice ${holder.code} (${holder.status}). Cancel that draft, or credit that invoice in full, before invoicing the job again.`
    const ar = `أمر العمل هذا مفوتر بالفعل بالفاتورة ${holder.code} (${holder.status}). ألغِ تلك المسودة، أو أصدر إشعاراً دائناً بكامل قيمة تلك الفاتورة، قبل فوترة أمر العمل مرة أخرى.`
    throw conflict(en, { en, ar })
  }
}

/** One live invoice per estimate (`drizzle/0203`), refused by name; the partial
 *  unique index `invoices_estimate_once_idx` decides a race. Cancelled and
 *  fully credited invoices release the estimate, as they do the job card. */
async function assertEstimateNotInvoiced(tx: Tx, estimate: EstimateRow): Promise<void> {
  const existing = await repo.findInvoiceCodeForEstimate(tx, estimate.id, INVOICE_JOB_RELEASED_STATUSES)
  if (existing) throw conflict(`${estimate.code} has already been invoiced as ${existing}.`)
}

/** The estimate a drafted invoice says its lines came from, locked: approved,
 *  on the same job card, and not billed yet. Read under the caller's RLS
 *  context, so another tenant's is the same 400 as one that never existed. */
async function lockEstimateToBill(tx: Tx, estimateId: string, jobCardId: string | undefined): Promise<EstimateRow> {
  const estimate = await repo.findEstimateForUpdate(tx, estimateId)
  if (!estimate) throw badRequest('That estimate does not exist.', 'estimateId')
  if ((estimate.jobCardId ?? null) !== (jobCardId ?? null)) {
    throw ruleViolated(`${estimate.code} does not belong to the job card this invoice bills.`, 'estimateId')
  }
  if (estimate.status !== 'approved') {
    throw ruleViolated(`Only an approved estimate can be invoiced — ${estimate.code} is ${estimate.status}.`, 'estimateId')
  }
  await assertEstimateNotInvoiced(tx, estimate)
  return estimate
}

/** An invoice that names an estimate never bills more than the customer
 *  approved. Less is accepted: a line dropped or a price lowered in the
 *  customer's favour needs no new approval. */
function assertWithinApproved(estimate: Pick<EstimateRow, 'code' | 'totalHalalas'>, totalHalalas: number): void {
  if (totalHalalas <= estimate.totalHalalas) return
  const total = sarString(totalHalalas)
  const approved = sarString(estimate.totalHalalas)
  const en = `This invoice comes to ${total}, more than the ${approved} the customer approved on ${estimate.code}. Lower it, or have the extra work approved first.`
  const ar = `إجمالي هذه الفاتورة ${total}، وهو أكثر من ${approved} التي وافق عليها العميل في التسعيرة ${estimate.code}. خفّض المبلغ، أو احصل على الموافقة على العمل الإضافي أولاً.`
  throw conflict(en, { en, ar })
}

/** The same rule for an invoice already linked to its estimate, or to none. */
async function assertLinkedWithinApproved(tx: Tx, estimateId: string | null, totalHalalas: number): Promise<void> {
  if (!estimateId) return
  const estimate = await repo.findEstimateForUpdate(tx, estimateId)
  if (estimate) assertWithinApproved(estimate, totalHalalas)
}

/** The due date is today or later on the organization's calendar
 *  (`checkInvoiceDueDate`). Asked by every write that sets a due date, and again
 *  at issue, where the date is about to become the receivable's. */
export async function assertDueDate(tx: Tx, orgId: string, dueDate: string): Promise<void> {
  const failure = checkInvoiceDueDate({ dueDate, invoiceDate: await orgDay(tx, orgId) })
  if (failure) throw ruleViolated(failure.message, 'dueDate', failure.messages)
}

type DraftLine = InvoiceCreate['lines'][number]

function invoiceLineRows(principal: Principal, invoice: Pick<InvoiceRow, 'id' | 'branchId'>, lines: readonly DraftLine[], taxIds: readonly string[]) {
  return lines.map((line, index) => ({
    id: ulid(),
    orgId: principal.orgId,
    branchId: invoice.branchId,
    invoiceId: invoice.id,
    description: line.description,
    descriptionAr: line.descriptionAr ?? null,
    kind: line.kind,
    qty: line.qty,
    unitPriceHalalas: line.unitPriceHalalas,
    partSku: line.partSku ?? null,
    cannedJobId: line.cannedJobId ?? null,
    taxId: taxIds[index] as string,
    incomeAccountId: line.incomeAccountId ?? null,
    sort: index,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  }))
}

/** A draft invoice from the caller's lines; every figure is computed here. */
export async function createInvoice(
  tx: Tx,
  principal: Principal,
  input: InvoiceCreate,
  meta: AuditMeta,
): Promise<InvoiceRow> {
  await assertDueDate(tx, principal.orgId, input.dueDate)
  /* DF-002: only when a job card is named. An invoice with no job card behind
   * it — a parts-only sale, a fee — is a real case; that remaining gap is
   * recorded in project-control/DOCUMENTATION_FINDINGS.json. */
  let job: { branchId: string | null } | undefined
  if (input.jobCardId) {
    job = await assertJobInvoiceable(tx, input.jobCardId)
    await assertJobNotInvoiced(tx, input.jobCardId)
  }
  const estimate = input.estimateId ? await lockEstimateToBill(tx, input.estimateId, input.jobCardId) : undefined

  /* Who pays (V5-05): an invoice for a known vehicle raised without a customer
   * named is billed to the responsible payer recorded on that vehicle. Only
   * fills the gap: a caller that names a customer keeps it. */
  let billingCustomerId: string | null = input.customerId ?? null
  let billingCustomerName: string = input.customerName
  if (input.vehicleId && !input.customerId) {
    const payer = await resolvePayerForBilling(tx, input.vehicleId)
    if (payer?.customerId) {
      billingCustomerId = payer.customerId
      billingCustomerName = payer.customerName
    }
  }
  /* SALIS §12 rule 2: a fleet customer's service contract must be usable when
   * the invoice is raised, checked on the customer actually billed, before
   * any INV number is consumed. */
  await assertFleetContractUsable(tx, billingCustomerId ?? undefined)

  const priced = input.lines.map((line) => ({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas }))
  const { subtotalHalalas } = computeInvoiceTotals(priced)
  const totals = computeInvoiceTotals(priced, greaterDiscountHalalas(subtotalHalalas, input))
  if (estimate) assertWithinApproved(estimate, totals.totalHalalas)
  /* MM-11: the promotion travels only with the discount it produced. One the
   * user changed is their own figure, and the code stays with the estimate. */
  const discountCodeId =
    estimate?.discountCodeId && totals.discountHalalas === estimate.discountHalalas ? estimate.discountCodeId : null

  /* A customer id the caller cannot see adds nothing of that customer's. */
  const buyerSource =
    input.customerId && !(await repo.customerExists(tx, principal.orgId, input.customerId)) ? null : billingCustomerId
  const buyer = await resolveBuyer(tx, principal.orgId, input, buyerSource)

  const id = ulid()
  const invoice = await repo.insertInvoice(tx, {
    id,
    orgId: principal.orgId,
    branchId: branchOfWork(principal, job, estimate),
    code: await nextCode(tx, 'INV'),
    customerId: billingCustomerId,
    customerName: billingCustomerName,
    jobCardId: input.jobCardId ?? null,
    estimateId: estimate?.id ?? null,
    discountCodeId,
    vehicleId: input.vehicleId ?? null,
    dueDate: input.dueDate,
    status: 'draft',
    subtotalHalalas: totals.subtotalHalalas,
    taxHalalas: totals.taxHalalas,
    discountHalalas: totals.discountHalalas,
    totalHalalas: totals.totalHalalas,
    ...buyer,
    notes: input.notes ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!invoice) throw notFound('Invoice')

  const lineTaxIds = await prepareDocumentLines(tx, principal, input.lines)
  await repo.insertInvoiceLines(tx, invoiceLineRows(principal, invoice, input.lines, lineTaxIds))

  if (estimate && discountCodeId) {
    await repo.moveRedemptionToInvoice(tx, {
      orgId: principal.orgId,
      discountCodeId,
      estimateId: estimate.id,
      invoiceId: id,
      userId: principal.userId,
    })
  }

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'invoice',
    entityId: id,
    after: invoice,
    ...(estimate ? { reason: `raised from estimate ${estimate.code}` } : {}),
    ...meta,
  })
  if (estimate) await auditEstimateInvoiced(tx, principal, estimate.id, invoice, meta)
  return invoice
}

/** The estimate's own trail, so the chain reads forwards from either end. */
async function auditEstimateInvoiced(
  tx: Tx,
  principal: Principal,
  estimateId: string,
  invoice: InvoiceRow,
  meta: AuditMeta,
): Promise<void> {
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'estimate',
    entityId: estimateId,
    before: { invoiceId: null },
    after: { invoiceId: invoice.id, invoiceCode: invoice.code },
    reason: 'invoiced',
    ...meta,
  })
}

/** Edits a draft. An issued invoice is immutable (409): raise a credit note. */
export async function updateInvoice(
  tx: Tx,
  principal: Principal,
  ref: string,
  input: InvoiceUpdate,
  meta: AuditMeta,
): Promise<InvoiceRow> {
  const before = await loadInvoice(tx, ref)
  /* A status move by edit is checked against the lifecycle first: the only
   * edit moves are draft to cancelled (and the no-op of repeating the current
   * status). An edit that moves no status on an issued invoice is the 409. */
  if (input.status && input.status !== before.status) {
    assertTransition('invoice', before.status, input.status, { via: 'edit' })
  }
  if (before.issuedAt) {
    throw conflict('An issued invoice is immutable. Raise a credit note instead.')
  }

  /* Only when the date is being changed: a draft left past its date can still be
   * cancelled, or have its notes corrected, without a new one. */
  if (input.dueDate && input.dueDate !== before.dueDate) await assertDueDate(tx, before.orgId, input.dueDate)

  const patch: Partial<InvoiceInsert> = { updatedBy: principal.userId }
  if (input.customerName) patch.customerName = input.customerName
  if (input.dueDate) patch.dueDate = input.dueDate
  if (input.notes !== undefined) patch.notes = input.notes
  if (input.status) patch.status = input.status
  /* The buyer's registration and address decide the ZATCA profile (standard or
   * simplified) at issue, so a draft may still correct them. */
  if (input.buyerVatNumber !== undefined) patch.buyerVatNumber = input.buyerVatNumber
  if (input.buyerAddress !== undefined) patch.buyerAddress = input.buyerAddress

  if (input.lines) {
    const totals = computeInvoiceTotals(
      input.lines.map((l) => ({ qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })),
      input.discountHalalas ?? before.discountHalalas,
    )
    await assertLinkedWithinApproved(tx, before.estimateId, totals.totalHalalas)
    Object.assign(patch, totals)
    const patchTaxIds = await prepareDocumentLines(tx, principal, input.lines)
    await repo.deleteInvoiceLines(tx, before.id)
    await repo.insertInvoiceLines(tx, invoiceLineRows(principal, before, input.lines, patchTaxIds))
  }

  const after = await repo.updateInvoiceAtVersion(tx, before.id, before.version, patch)
  if (!after) throw conflict('This invoice changed since you loaded it.')

  await writeAudit(tx, { actor: principal, action: 'update', entity: 'invoice', entityId: after.id, before, after, ...meta })
  return after
}

/** What one estimate line bills. A line that predates job core bills as it
 *  stands. A versioned one bills only by the payer's own decision: approved in
 *  full, adjusted at the approved amount, and never when it is rework, pending,
 *  rejected or on a superseded version. A part that was returned is not billed. */
function billableEstimateLine(
  { line, versionStatus }: Awaited<ReturnType<typeof repo.listEstimateLines>>[number],
  returned: ReadonlySet<string>,
): repo.EstimateLineRow[] {
  if (returned.has(line.id)) return []
  if (line.versionId === null) return [line]
  if (line.isRework || versionStatus === 'superseded') return []
  if (line.payerDecision === 'approved') return [line]
  if (line.payerDecision === 'adjusted' && line.approvedHalalas !== null) {
    return [{ ...line, qty: 1, unitPriceHalalas: line.approvedHalalas }]
  }
  return []
}

/** What raising an invoice from an estimate still needs from the caller. */
export interface EstimateInvoiceInput {
  dueDate: string
  buyerVatNumber?: string
  buyerAddress?: BuyerAddress
  notes?: string
}

/** An invoice from an APPROVED estimate (DF-007). The lines are copied from
 *  the database, not the request; the totals are recomputed and must still
 *  come to what was approved (409 otherwise); and an estimate is invoiced once
 *  (`invoices.estimate_id` carries a partial unique index behind this check). */
export async function invoiceFromEstimate(
  tx: Tx,
  principal: Principal,
  estimateRef: string,
  input: EstimateInvoiceInput,
  meta: AuditMeta,
): Promise<InvoiceRow> {
  const estimate = await repo.findEstimateForUpdate(tx, estimateRef)
  if (!estimate) throw notFound('Estimate')

  if (estimate.status !== 'approved') {
    throw ruleViolated(`Only an approved estimate can be invoiced — ${estimate.code} is ${estimate.status}.`, 'status')
  }

  await assertDueDate(tx, principal.orgId, input.dueDate)

  /* DEF-007: the same job-card guard as invoice create, before any insert, so
   * a refusal writes nothing and consumes no INV number. */
  const job = estimate.jobCardId ? await assertJobInvoiceable(tx, estimate.jobCardId) : undefined

  /* SALIS §12 rule 2: the invoice carries the estimate's customer, so the
   * fleet-contract gate applies here too. */
  await assertFleetContractUsable(tx, estimate.customerId)

  /* The route's own check, so the caller gets the existing invoice's code
   * rather than a bare unique-violation. */
  await assertEstimateNotInvoiced(tx, estimate)
  /* One live invoice per job card (drizzle/0184): an estimate that names a
   * job already billed by another invoice — one typed in by hand, or raised
   * from a second estimate for the same job — is refused here rather than
   * billing the job twice. */
  if (estimate.jobCardId) await assertJobNotInvoiced(tx, estimate.jobCardId)

  const estimateRows = await repo.listEstimateLines(tx, estimate.id)
  const returned = await returnedPartLineIds(tx, estimateRows.map((row) => row.line.id))
  const lines = estimateRows.flatMap((row) => billableEstimateLine(row, returned))
  if (lines.length === 0) throw ruleViolated('That estimate has no lines to invoice.', 'lines')

  const totals = computeInvoiceTotals(
    lines.map((line) => ({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas })),
    estimate.discountHalalas,
  )
  /* If the lines moved after the approval, the authorised amount and the
   * billed amount are not the same number: a refusal, not a rounding note. */
  if (totals.totalHalalas !== estimate.totalHalalas) {
    throw conflict(
      `${estimate.code} was approved at ${estimate.totalHalalas} halalas but its lines now come to ${totals.totalHalalas}. Re-approve it before invoicing.`,
    )
  }

  const buyer = await resolveBuyer(tx, principal.orgId, input, estimate.customerId)

  const invoiceId = ulid()
  const invoice = await repo.insertInvoice(tx, {
    id: invoiceId,
    orgId: principal.orgId,
    branchId: branchOfWork(principal, job, estimate),
    code: await nextCode(tx, 'INV'),
    customerId: estimate.customerId,
    customerName: estimate.customerName,
    /* Both links travel with it: the estimate and the estimate's job card. */
    estimateId: estimate.id,
    jobCardId: estimate.jobCardId,
    vehicleId: estimate.vehicleId,
    dueDate: input.dueDate,
    status: 'draft',
    subtotalHalalas: totals.subtotalHalalas,
    taxHalalas: totals.taxHalalas,
    discountHalalas: totals.discountHalalas,
    totalHalalas: totals.totalHalalas,
    ...buyer,
    notes: input.notes ?? estimate.notes,
    createdBy: principal.userId,
    updatedBy: principal.userId,
    /* MM-11: the promotion travels with the money it produced; the invoice
     * inherits `discount_code_id` for provenance and consumes no second
     * redemption. */
    discountCodeId: estimate.discountCodeId,
  })
  if (!invoice) throw notFound('Invoice')

  const estimateTaxIds = await resolveLineTaxIds(tx, principal, lines.map(() => ({ taxId: null })))
  await repo.insertInvoiceLines(
    tx,
    lines.map((line, index) => ({
      id: ulid(),
      orgId: principal.orgId,
      branchId: invoice.branchId,
      invoiceId,
      description: line.description,
      descriptionAr: line.descriptionAr,
      kind: line.kind,
      qty: line.qty,
      unitPriceHalalas: line.unitPriceHalalas,
      partSku: line.partSku,
      taxId: estimateTaxIds[index] as string,
      sort: index,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })),
  )

  /* The redemption moves with the discount: it belongs to the document that
   * carries the money off, and after this the invoice does. The counter does
   * not move — the customer used the code once. */
  if (estimate.discountCodeId) {
    await repo.moveRedemptionToInvoice(tx, {
      orgId: principal.orgId,
      discountCodeId: estimate.discountCodeId,
      estimateId: estimate.id,
      invoiceId,
      userId: principal.userId,
    })
  }

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'invoice',
    entityId: invoiceId,
    after: invoice,
    reason: `raised from estimate ${estimate.code}`,
    ...meta,
  })
  await auditEstimateInvoiced(tx, principal, estimate.id, invoice, meta)
  return invoice
}

const BUYER_VAT_MISSING = {
  en: 'A B2B (standard) tax invoice needs the buyer’s VAT number. Add it to the draft before issuing.',
  ar: 'الفاتورة الضريبية لمنشأة تحتاج إلى الرقم الضريبي للمشتري. أضفه إلى المسودة قبل الإصدار.',
}

const BUYER_ADDRESS_MISSING = {
  en: 'A standard (B2B) tax invoice needs the buyer’s national address. Add it to the draft before issuing.',
  ar: 'الفاتورة الضريبية لمنشأة تحتاج إلى العنوان الوطني للمشتري. أضفه إلى المسودة قبل الإصدار.',
}

export interface IssuedInvoice {
  after: InvoiceRow
  /** The ZATCA queue row to submit after commit, when the org is onboarded. */
  submissionId: string | null
  profile: 'standard' | 'simplified'
}

/** Issues a draft: chains it (ZATCA Phase 2 when this deployment can sign,
 *  Phase 1 otherwise), posts the receivable, and moves the job card on.
 *
 *  `kind`, when given, is the invoice kind billing decided; otherwise the
 *  draft's own, else what its buyer VAT number says. It is written onto the
 *  row as it is issued, and the ZATCA profile follows it. */
export async function issueInvoice(
  tx: Tx,
  principal: Principal,
  ref: string,
  ctx: { zatca?: ZatcaService; jobFlow: JobFlow; meta: AuditMeta; kind?: InvoiceKind },
): Promise<IssuedInvoice> {
  const { zatca, meta } = ctx
  const before = await loadInvoice(tx, ref)
  /* Issuing twice is a 409 (it already happened; reload). Any other state that
   * cannot reach `unpaid` is a 422 from the lifecycle table. Both stay ahead of
   * the ceiling and the chain lock, so a refused issue never queues on the
   * org's chain. */
  if (before.issuedAt) throw conflict('This invoice has already been issued.')
  assertTransition('invoice', before.status, 'unpaid', { allowSame: false })

  /* A draft can wait past the due date it was saved with. It is refused rather
   * than issued already late, and the date is never moved for the user. */
  await assertDueDate(tx, before.orgId, before.dueDate)

  /* Issuing commits the amount, so it must be within the issuer's ceiling —
   * the same rule the approval inbox applies. */
  requireApproval(principal, before.totalHalalas)
  /* Checked again where the amount becomes final: a draft's total can also rise
   * by taking its discount code off, which is another module's route. */
  await assertLinkedWithinApproved(tx, before.estimateId, before.totalHalalas)

  /* ZATCA Phase 2 with an active EGS unit; without one the invoice issues as
   * Phase 1 (QR, v1 hash). Decided before the chain lock, with the profile's
   * own refusals. */
  const unit = zatca ? await zatca.unitForSigning(tx, before.orgId) : null
  const kind: InvoiceKind = ctx.kind ?? (before.invoiceKind as InvoiceKind | null) ?? defaultKind(before.buyerVatNumber)
  if (kind === 'b2b' && !before.buyerVatNumber) {
    throw ruleViolated(BUYER_VAT_MISSING.en, 'buyerVatNumber', BUYER_VAT_MISSING)
  }
  const profile = profileOfKind(kind)
  if (unit && profile === 'standard' && !before.buyerAddress) {
    throw ruleViolated(
      BUYER_ADDRESS_MISSING.en,
      'buyerAddress',
      BUYER_ADDRESS_MISSING,
    )
  }
  const lines = unit ? await repo.listInvoiceLines(tx, before.id) : []

  /* The hash chain is the organization's and linear. Its head is the org-wide
   * INV-CHAIN row, locked until commit, so concurrent issuers queue and each
   * extends the one before; the head's count is this document's ICV. */
  const { previousHash: previous, icv } = await lockChain(tx, before.orgId)

  /* The seller identity, captured onto the row at the moment the invoice
   * becomes a tax document, so a later org-settings change cannot reach back
   * into an issued invoice. Under Phase 2 it is the onboarded EGS unit's. */
  const orgRow = await repo.findOrgSeller(tx, before.orgId)
  if (!unit && !orgRow?.vatNumber) {
    throw ruleViolated(
      'This organization has no VAT registration number on file. Set it in organization settings before issuing invoices.',
    )
  }
  const seller = unit
    ? { name: unit.sellerName, vatNumber: unit.vatNumber }
    : { name: (orgRow as { name: string }).name, vatNumber: orgRow?.vatNumber as string }

  /* The tax point, read once: issued_at and the QR's tag 3 are this one value.
   * Taken after the chain lock, so issued_at order follows chain order. */
  const issuedAt = new Date()

  let set: Partial<InvoiceInsert>
  if (unit && zatca) {
    const position = ZatcaService.position({ icv, pih: pihOf(previous), issuedAt })
    let signed
    try {
      signed = zatca.sign(invoiceDocument({ ...before, invoiceKind: kind }, lines, unit, position), unit)
    } catch (err) {
      /* The document cannot be formed; the transaction rolls back, still a
       * draft, the chain head unmoved. */
      if (err instanceof ZatcaTotalsError) throw ruleViolated(err.message)
      if (err instanceof QrValueTooLong) {
        throw ruleViolated(
          `A ZATCA QR value (tag ${err.tag}) is ${err.length} bytes in UTF-8; the QR carries at most 255. Shorten the seller name.`,
          'sellerName',
        )
      }
      throw err
    }
    set = {
      status: profile === 'standard' ? 'pending_clearance' : 'unpaid',
      issuedAt,
      hashPrev: previous,
      hashSelf: signed.invoiceHash,
      hashScheme: 'zatca',
      icv,
      sellerVatNumber: seller.vatNumber,
      qrCode: signed.qr,
      signedXml: signed.xml,
      zatcaUuid: position.uuid,
      zatcaProfile: profile,
      zatcaStatus: profile === 'standard' ? 'pending_clearance' : 'pending_reporting',
      zatcaMessages: { warnings: signed.warnings },
    }
  } else {
    /* `zatcaQr` refuses a seller name over 255 UTF-8 bytes with a 422 before
     * the UPDATE runs; the transaction rolls back and nothing is posted. */
    set = {
      status: 'unpaid',
      issuedAt,
      hashPrev: previous,
      hashSelf: v1Hash(before, previous),
      hashScheme: 'v1',
      icv,
      sellerVatNumber: seller.vatNumber,
      qrCode: zatcaQr(before, seller, issuedAt),
    }
  }

  const after = await repo.updateInvoiceAtVersion(tx, before.id, before.version, {
    ...set,
    invoiceKind: kind,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This invoice changed since you loaded it.')
  /* Same transaction: the head moves if and only if this invoice was issued. */
  await advanceInvoiceChain(tx, before.orgId, after.hashSelf as string)
  await ctx.jobFlow.invoiceIssued(tx, principal, after.jobCardId, meta)

  const submissionId =
    unit && zatca
      ? await zatca.enqueue(tx, {
          orgId: before.orgId,
          documentType: 'invoice',
          documentId: after.id,
          egsUnitId: (unit as { id: string }).id,
          profile,
          issuedAt,
        })
      : null

  /* DF-001: issuing is the moment the sale becomes a receivable. Dr
   * receivables; Cr revenue for the net and Cr VAT payable for the tax.
   * Posted in the same transaction as the status change. A standard invoice
   * awaiting clearance is posted by the queue when ZATCA clears it. */
  if (after.status === 'unpaid' && !(await alreadyPosted(tx, 'invoice', after.id))) {
    /* The tax point's day in the workshop's calendar: the day ZATCA's IssueDate
     * names, and the month whose period lock applies. */
    const invoiceDate = await orgDay(tx, before.orgId, issuedAt)
    /* F1-05: the invoice's own due date, and the receivable the customer's partner names. */
    const counterparty = await customerDocumentPosting(tx, before.orgId, before.customerId, invoiceDate, before.dueDate)
    await postJournalEntry(tx, principal, {
      journal: 'INV',
      entryDate: invoiceDate,
      ref: before.code,
      narration: `Invoice ${before.code} issued to ${before.customerName}`,
      source: 'invoice',
      sourceId: after.id,
      moveType: 'out_invoice',
      partnerId: counterparty.partnerId,
      invoiceDate,
      invoiceDateDue: counterparty.dueDate,
      lines: [
        {
          ...counterparty.receivable,
          debitHalalas: before.totalHalalas,
          partnerId: counterparty.partnerId,
          name: `Invoice ${before.code}`,
          dateMaturity: counterparty.dueDate,
        },
        /* F1-06: one income line per invoice line, the discount on its own
         * line, one tax line per tax. */
        ...(await documentIncomeLines(tx, principal, {
          side: 'invoice',
          lines: await invoiceLinesForPosting(tx, before.orgId, after.id),
          subtotalHalalas: before.subtotalHalalas,
          discountHalalas: before.discountHalalas,
          taxHalalas: before.taxHalalas,
          offset: 1,
          fallbackName: `Invoice ${before.code}`,
        })),
      ],
    })
  }

  await writeAudit(tx, {
    actor: principal,
    action: 'issue',
    entity: 'invoice',
    entityId: after.id,
    before,
    /* The signed XML is on the row; the audit keeps the facts, not the document twice. */
    after: { ...after, signedXml: after.signedXml ? '[stored on the invoice]' : null },
    ...meta,
  })
  return { after, submissionId, profile }
}

export async function invoiceLinesFor(tx: Tx, ref: string): Promise<InvoiceLineRecord[]> {
  const invoice = await loadInvoice(tx, ref)
  return repo.listInvoiceLines(tx, invoice.id)
}

export async function paymentsFor(tx: Tx, ref: string): Promise<PaymentRecord[]> {
  const invoice = await loadInvoice(tx, ref)
  return repo.listPayments(tx, invoice.id)
}

export interface SettleInput {
  amountHalalas: number | 'balance'
  /** Free text in the table; the routes narrow it to the contract's tender
   *  list, and a gateway capture records the card gateway. */
  method: string
  paidOn?: string
  reference?: string
  note?: string
  via: 'payment' | 'receipt'
}

/** What is still owed on an invoice — the figure `settleInvoice` will accept,
 *  and so the one a card checkout must ask the gateway for. Net of issued
 *  credit that reduced the receivable (`drizzle/0032`). F1-07: a payment
 *  registered in Accounting settles the move through matching only, so
 *  whichever is lower is what is still owed. */
export async function outstandingOf(tx: Tx, invoice: InvoiceRow): Promise<number> {
  const documentBalance = invoice.totalHalalas - invoice.paidHalalas - invoice.creditAppliedHalalas
  const twin = await moveFactOf(tx, 'invoice', invoice.id)
  return twin.residualHalalas === null ? documentBalance : Math.min(documentBalance, Math.max(0, twin.residualHalalas))
}

/** Money in against one invoice — the single path a counter payment, a
 *  receipt and a gateway capture all take, so they cannot drift apart in what
 *  they write or post. Runs inside the caller's transaction and idempotency
 *  guard; a throw anywhere rolls every write back together.
 *
 *  `amountHalalas: 'balance'` settles whatever is outstanding, decided after
 *  the row lock, so a payment committed a moment earlier cannot leave it stale. */
export async function settleInvoice(
  tx: Tx,
  principal: Principal,
  invoiceRef: string,
  input: SettleInput,
  ctx: { jobFlow: JobFlow; meta: AuditMeta },
): Promise<{ payment: PaymentRecord; invoice: InvoiceRow | undefined; receipt: ReceiptRecord }> {
  const { meta } = ctx
  /* The row lock makes two simultaneous payments safe: the second waits, then
   * re-reads a balance that already includes the first. */
  const invoice = await loadInvoice(tx, invoiceRef, { forUpdate: true })
  const balance = await outstandingOf(tx, invoice)
  const amount = input.amountHalalas === 'balance' ? balance : input.amountHalalas

  const failure = checkPayment({ amountHalalas: amount, balanceHalalas: balance, invoiceStatus: invoice.status })
  if (failure) throw ruleViolated(failure.message, failure.field)

  const paid = invoice.paidHalalas + amount
  /* A backstop that legal data cannot trip: checkPayment has already refused
   * the cases with its own words. */
  const next = paid + invoice.creditAppliedHalalas >= invoice.totalHalalas || amount >= balance ? 'paid' : 'partial'
  assertTransition('invoice', invoice.status, next)

  const paymentId = ulid()
  const paidOn = input.paidOn ?? (await orgDay(tx, invoice.orgId))
  const payment = await repo.insertPayment(tx, {
    id: paymentId,
    orgId: principal.orgId,
    branchId: principal.branchId,
    invoiceId: invoice.id,
    paidOn,
    method: input.method,
    methodAr: null,
    reference: input.reference ?? null,
    amountHalalas: amount,
    note: input.note ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!payment) throw notFound('Payment')
  /* Billing core: every payment's settlement is in `payment_allocations`; a
   * counter payment pays its one invoice directly. */
  await repo.insertPaymentAllocation(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: principal.branchId,
    paymentId,
    invoiceId: invoice.id,
    amountHalalas: amount,
    mode: 'direct',
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  const updated = await repo.updateLockedInvoice(tx, invoice.id, {
    paidHalalas: paid,
    status: next,
    updatedBy: principal.userId,
  })

  const receipt = await repo.insertReceipt(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: principal.branchId,
    code: await nextCode(tx, 'RCP'),
    receiptDate: paidOn,
    customerName: invoice.customerName,
    invoiceCode: invoice.code,
    method: input.method,
    amountHalalas: amount,
    status: 'cleared',
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!receipt) throw notFound('Receipt')

  /* DF-001: collecting turns a receivable into cash — Dr cash, Cr receivables;
   * revenue was recognised at issue. No `alreadyPosted` guard: `paymentId` was
   * minted above; a retried request is stopped by the required Idempotency-Key.
   * F1-03/F1-07: in the journal of the tender, through its payment method line,
   * as an `account_payments` row whose receivable line is matched against the
   * invoice's. F1-05: credits the receivable the invoice's issue debited. */
  const receivable = await documentReceivable(tx, invoice.orgId, 'invoice', invoice.id)
  const partner = await partnerFor(tx, { orgId: invoice.orgId, customerId: invoice.customerId })
  const recorded = await recordAccountPayment(tx, principal, {
    paymentType: 'inbound',
    partnerType: 'customer',
    partnerRowId: partner?.id ?? null,
    linePartnerId: partner?.id ?? invoice.customerId,
    method: input.method,
    amountHalalas: amount,
    paymentDate: paidOn,
    memo: input.note ?? null,
    reference: input.reference ?? null,
    counterpart: receivable,
    posting: {
      source: 'payment',
      sourceId: paymentId,
      ref: invoice.code,
      narration:
        input.via === 'receipt'
          ? `Receipt ${receipt.code} against ${invoice.code}`
          : `Payment received against ${invoice.code}`,
      name: `Payment ${invoice.code}`,
    },
    source: 'payment',
    sourceId: paymentId,
  })
  const invoiceEntryId = await postedEntryIdOf(tx, 'invoice', invoice.id)
  if (invoiceEntryId) await matchLineAgainstEntries(tx, principal, recorded.counterpartLineId, [invoiceEntryId])
  await syncPaymentState(tx, 'invoice', invoice.id, {
    totalHalalas: invoice.totalHalalas,
    paidHalalas: paid,
    creditAppliedHalalas: invoice.creditAppliedHalalas,
  })

  /* CC-07: settling the invoice is the `paid` commission trigger, in the same
   * transaction and guarded by a unique index against a second accrual. */
  if (updated && next === 'paid') await accrueForInvoice(tx, principal, updated, 'paid')

  await writeAudit(tx, {
    actor: principal,
    action: 'pay',
    entity: 'invoice',
    entityId: invoice.id,
    before: { paidHalalas: invoice.paidHalalas, status: invoice.status },
    after: { paidHalalas: paid, status: updated?.status, paymentId },
    reason: input.note ?? null,
    ...meta,
  })
  if (input.via === 'receipt') {
    /* The receipt keeps its own trail entry. */
    await writeAudit(tx, { actor: principal, action: 'create', entity: 'receipt', entityId: receipt.id, after: receipt, ...meta })
  }

  /* Paid in full, by any route that settles, closes the card if signed off. */
  if (updated?.status === 'paid') await ctx.jobFlow.invoicePaid(tx, principal, updated.jobCardId, meta)
  return { payment, invoice: updated, receipt }
}

/* ========================================================== credit notes */

/** Issued and not already reversed (`INVOICE_CREDITABLE_STATUSES`). A paid
 *  invoice can be credited — its credit becomes refundable. */
const CREDITABLE_STATUSES: readonly string[] = INVOICE_CREDITABLE_STATUSES

function assertCreditable(invoice: InvoiceRow): void {
  if (invoice.status === 'credited') throw ruleViolated(`${invoice.code} has been fully credited.`, 'status')
  if (!CREDITABLE_STATUSES.includes(invoice.status)) {
    throw ruleViolated(`Only an issued invoice can be credited — ${invoice.code} is ${invoice.status}.`, 'status')
  }
  if (!invoice.issuedAt) {
    /* A credit note's billing reference carries the original's issue date.
     * Only a legacy row can be here. */
    throw ruleViolated(`${invoice.code} has no issue date on record, so it cannot be referenced by a credit note.`, 'status')
  }
}

/** A credit is priced line by line against the invoice's header, which is
 *  only sound if the header is what its lines add up to. */
function assertReconciles(invoice: InvoiceRow, lines: readonly InvoiceLineRecord[]): void {
  const recomputed = computeInvoiceTotals(
    lines.map((line) => ({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas })),
    invoice.discountHalalas,
  )
  if (
    recomputed.subtotalHalalas !== invoice.subtotalHalalas ||
    recomputed.discountHalalas !== invoice.discountHalalas ||
    recomputed.taxHalalas !== invoice.taxHalalas ||
    recomputed.totalHalalas !== invoice.totalHalalas
  ) {
    throw conflict(
      `${invoice.code} lines do not reconcile with its header (lines come to ${recomputed.totalHalalas} halalas, the invoice says ${invoice.totalHalalas}); it cannot be credited line by line.`,
    )
  }
}

/** Prices a credit of `requested` (milli-qty per line) on top of `credited`
 *  (already issued), by cumulative differencing (`computeCreditNoteTotals`). */
function priceCredit(
  invoice: InvoiceRow,
  lines: readonly InvoiceLineRecord[],
  credited: ReadonlyMap<string, number>,
  requested: ReadonlyMap<string, number>,
) {
  const header = {
    subtotalHalalas: invoice.subtotalHalalas,
    discountHalalas: invoice.discountHalalas,
    taxHalalas: invoice.taxHalalas,
    totalHalalas: invoice.totalHalalas,
  }
  const before = lines.map((line) => ({ qty: (credited.get(line.id) ?? 0) / QTY_SCALE, unitPriceHalalas: line.unitPriceHalalas }))
  const after = lines.map((line) => ({
    qty: ((credited.get(line.id) ?? 0) + (requested.get(line.id) ?? 0)) / QTY_SCALE,
    unitPriceHalalas: line.unitPriceHalalas,
  }))
  return computeCreditNoteTotals(header, before, after)
}

/** What already credits the invoice: every note that does or may, or the
 *  invoice's own running figure with the notes awaiting clearance, whichever is
 *  higher. An amount note names no line, so the per-line check cannot see it. */
async function creditedSoFar(
  tx: Tx,
  invoice: InvoiceRow,
  opts: { drafts: boolean; excludeId?: string },
): Promise<number> {
  return Math.max(
    await repo.creditCommitments(tx, invoice.id, opts),
    invoice.creditedHalalas + (await repo.pendingCreditTotal(tx, invoice.id)),
  )
}

function overCredit(note: { en: string; ar: string }, invoiceCode: string, field: string): ApiError {
  const en = `${note.en} would credit more than is left of ${invoiceCode}.`
  return ruleViolated(en, field, { en, ar: `يتجاوز ${note.ar} المتبقي من الفاتورة ${invoiceCode}.` })
}

/** A note with everything its wire shape shows. */
export interface CreditNoteDetail {
  note: CreditNoteRecord
  lines: CreditNoteLineRecord[]
  refunds: CreditNoteRefundRecord[]
  move?: MoveFacts
}

export async function creditNoteDetail(tx: Tx, note: CreditNoteRecord): Promise<CreditNoteDetail> {
  return {
    note,
    lines: await repo.listCreditNoteLines(tx, note.id),
    refunds: await repo.listCreditNoteRefunds(tx, note.id),
    move: await moveFactOf(tx, 'credit_note', note.id),
  }
}

/** A draft credit note. No money moves and no quantity is reserved: the draft
 *  is validated against the notes already ISSUED, and re-validated and
 *  re-priced at issue under the invoice lock. */
export async function createCreditNote(
  tx: Tx,
  principal: Principal,
  invoiceRef: string,
  input: CreditNoteCreate,
  meta: AuditMeta,
): Promise<CreditNoteDetail> {
  /* Another tenant's invoice is invisible under RLS: a 404, never a 403.
   * Locked, so what is left to credit is read with no settlement in flight. */
  const invoice = await loadInvoice(tx, invoiceRef, { forUpdate: true })
  assertCreditable(invoice)
  const lines = await repo.listInvoiceLines(tx, invoice.id)
  assertReconciles(invoice, lines)
  const credited = await repo.creditedByLine(tx, invoice.id)

  /* Which lines, and how much of each. */
  const requested = new Map<string, number>()
  if (!input.lines) {
    for (const line of lines) {
      const remaining = quantityToMilli(line.qty) - (credited.get(line.id) ?? 0)
      if (remaining > 0) requested.set(line.id, remaining)
    }
    if (requested.size === 0) throw ruleViolated(`${invoice.code} has nothing left to credit.`, 'lines')
  } else {
    const byId = new Map(lines.map((line) => [line.id, line]))
    input.lines.forEach((wanted, index) => {
      const line = byId.get(wanted.invoiceLineId)
      if (!line) throw badRequest(`That line is not on ${invoice.code}.`, `lines.${index}.invoiceLineId`)
      const failure = checkCreditQuantity({
        invoiceQty: line.qty,
        creditedQty: (credited.get(line.id) ?? 0) / QTY_SCALE,
        requestedQty: wanted.qty,
        index,
        label: line.description,
      })
      if (failure) throw ruleViolated(failure.message, failure.field)
      requested.set(line.id, quantityToMilli(wanted.qty))
    })
  }

  const totals = priceCredit(invoice, lines, credited, requested)
  if (totals.totalHalalas <= 0) throw ruleViolated('This credit comes to SAR 0; there is nothing to credit.', 'lines')
  /* Every issued or pending credit of either kind (line or amount) plus this
   * one stays within the invoice. Competing drafts are judged when they issue. */
  if ((await creditedSoFar(tx, invoice, { drafts: false })) + totals.totalHalalas > invoice.totalHalalas) {
    throw overCredit({ en: 'This credit note', ar: 'هذا الإشعار الدائن' }, invoice.code, 'lines')
  }

  const cnId = ulid()
  const cn = await repo.insertCreditNote(tx, {
    id: cnId,
    orgId: principal.orgId,
    /* The invoice's branch, not the caller's: the note belongs with the
     * document it corrects, and r_branch then shows both or neither. */
    branchId: invoice.branchId,
    code: await nextCode(tx, 'CN'),
    invoiceId: invoice.id,
    invoiceCode: invoice.code,
    invoiceIssuedAt: invoice.issuedAt as Date,
    customerId: invoice.customerId,
    customerName: invoice.customerName,
    status: 'draft',
    reasonCode: input.reasonCode,
    reason: input.reason,
    subtotalHalalas: totals.subtotalHalalas,
    discountHalalas: totals.discountHalalas,
    taxHalalas: totals.taxHalalas,
    totalHalalas: totals.totalHalalas,
    buyerVatNumber: invoice.buyerVatNumber,
    notes: input.notes ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!cn) throw notFound('Credit note')

  const lineById = new Map(lines.map((line) => [line.id, line]))
  /* F1-06: a credit-note line carries the tax and income account of the line
   * it credits, unless the request names others. */
  const overrideOf = new Map((input.lines ?? []).map((l) => [l.invoiceLineId, l]))
  const requestedLines = [...requested.entries()].map(([lineId, milli]) => {
    const line = lineById.get(lineId) as InvoiceLineRecord
    const override = overrideOf.get(lineId)
    return {
      lineId,
      milli,
      line,
      taxId: override?.taxId ?? null,
      incomeAccountId: override?.incomeAccountId ?? line.incomeAccountId ?? null,
    }
  })
  const given = [...overrideOf.values()].filter((l) => l.taxId || l.incomeAccountId)
  if (given.length > 0) await prepareDocumentLines(tx, principal, given)
  const inherited = await inheritedLineTaxIds(tx, principal, requestedLines.map((l) => l.taxId ?? l.line.taxId))
  const creditTaxByLine = new Map(requestedLines.map((l, i) => [l.lineId, inherited[i] as string]))
  const creditIncomeByLine = new Map(requestedLines.map((l) => [l.lineId, l.incomeAccountId]))
  const cnLines = await repo.insertCreditNoteLines(
    tx,
    [...requested.entries()].map(([lineId, milli], index) => {
      const line = lineById.get(lineId) as InvoiceLineRecord
      return {
        id: ulid(),
        orgId: principal.orgId,
        branchId: invoice.branchId,
        creditNoteId: cnId,
        invoiceLineId: lineId,
        description: line.description,
        descriptionAr: line.descriptionAr,
        kind: line.kind,
        qty: milli / QTY_SCALE,
        unitPriceHalalas: line.unitPriceHalalas,
        taxId: creditTaxByLine.get(lineId) as string,
        incomeAccountId: creditIncomeByLine.get(lineId) ?? null,
        sort: index,
        createdBy: principal.userId,
        updatedBy: principal.userId,
      }
    }),
  )

  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'credit_note',
    entityId: cnId,
    after: cn,
    reason: `against ${invoice.code}: ${input.reason}`,
    ...meta,
  })
  return { note: cn, lines: [...cnLines].sort((a, b) => a.sort - b.sort), refunds: [] }
}

const NO_NET_FOR_GROSS = {
  en: 'No net amount reaches exactly that total at VAT 15%; adjust it by one halala.',
  ar: 'لا يوجد مبلغ صافٍ يبلغ هذا الإجمالي تمامًا بضريبة 15%؛ عدّله بهللة واحدة.',
}

/** A draft credit note of a set amount incl. VAT 15%: a short pay accepted, a
 *  dispute settled (billing core). It names no invoice line: one line, quantity
 *  1, at the net that reaches exactly that gross; the tax and income account
 *  are the invoice's first line's. Refused when VAT rounding cannot reach the
 *  amount to the halala, or when it exceeds what is left of the invoice.
 *  Issued like any other note. */
export async function createAmountCreditNote(
  tx: Tx,
  principal: Principal,
  invoiceRef: string,
  input: { grossHalalas: number; reason: string; description: string; descriptionAr: string },
  meta: AuditMeta,
): Promise<CreditNoteDetail> {
  const invoice = await loadInvoice(tx, invoiceRef, { forUpdate: true })
  assertCreditable(invoice)
  const split = creditFromGross(input.grossHalalas)
  if (!split) throw ruleViolated(NO_NET_FOR_GROSS.en, 'amountHalalas', NO_NET_FOR_GROSS)
  /* Drafts count here: two settlements racing on one invoice must not both fit. */
  const left = invoice.totalHalalas - (await creditedSoFar(tx, invoice, { drafts: true }))
  if (input.grossHalalas > left) {
    const en = `That credit is more than is left of ${invoice.code}.`
    throw ruleViolated(en, 'amountHalalas', { en, ar: `هذا الإشعار أكبر من المتبقي من الفاتورة ${invoice.code}.` })
  }
  const [first] = await repo.listInvoiceLines(tx, invoice.id)
  const [taxId] = await inheritedLineTaxIds(tx, principal, [first?.taxId ?? null])
  const cnId = ulid()
  const cn = await repo.insertCreditNote(tx, {
    id: cnId,
    orgId: principal.orgId,
    branchId: invoice.branchId,
    code: await nextCode(tx, 'CN'),
    invoiceId: invoice.id,
    invoiceCode: invoice.code,
    invoiceIssuedAt: invoice.issuedAt as Date,
    customerId: invoice.customerId,
    customerName: invoice.customerName,
    status: 'draft',
    reasonCode: 'amount_changed',
    reason: input.reason,
    subtotalHalalas: split.netHalalas,
    discountHalalas: 0,
    taxHalalas: split.vatHalalas,
    totalHalalas: input.grossHalalas,
    buyerVatNumber: invoice.buyerVatNumber,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!cn) throw notFound('Credit note')
  const lines = await repo.insertCreditNoteLines(tx, [
    {
      id: ulid(),
      orgId: principal.orgId,
      branchId: invoice.branchId,
      creditNoteId: cnId,
      invoiceLineId: null,
      description: input.description,
      descriptionAr: input.descriptionAr,
      kind: first?.kind ?? 'labour',
      qty: 1,
      unitPriceHalalas: split.netHalalas,
      taxId: taxId as string,
      incomeAccountId: first?.incomeAccountId ?? null,
      sort: 0,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    },
  ])
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'credit_note',
    entityId: cnId,
    after: cn,
    reason: `against ${invoice.code}: ${input.reason}`,
    ...meta,
  })
  return { note: cn, lines, refunds: [] }
}

export interface IssuedCreditNote {
  detail: CreditNoteDetail
  submissionId: string | null
  profile: 'standard' | 'simplified'
  id: string
  orgId: string
}

/** The note becomes a tax document, the invoice's credited figures and status
 *  move, and the ledger reversal is posted, all in one transaction. The
 *  status guard is the replay guard (a second issue is 409). The amounts
 *  stored are the ones recomputed here, under the lock. */
export async function issueCreditNote(
  tx: Tx,
  principal: Principal,
  ref: string,
  ctx: { zatca?: ZatcaService; meta: AuditMeta },
): Promise<IssuedCreditNote> {
  const { zatca, meta } = ctx
  const { invoice, cn } = await lockCreditNoteAndInvoice(tx, ref)
  if (cn.status === 'issued') throw conflict('This credit note has already been issued.')
  assertTransition('creditNote', cn.status, 'issued', { allowSame: false })
  assertCreditable(invoice)
  const lines = await repo.listInvoiceLines(tx, invoice.id)
  assertReconciles(invoice, lines)

  /* Re-validate against what is issued NOW: this is where the second of two
   * competing drafts is refused. */
  const cnLines = await repo.listCreditNoteLines(tx, cn.id)
  const credited = await repo.creditedByLine(tx, invoice.id)
  const byId = new Map(lines.map((line) => [line.id, line]))
  const requested = new Map<string, number>()
  /* An amount note (a short pay accepted, a dispute settled) names no invoice
   * line; its own lines price it, with no discount. */
  const amountNote = cnLines.length > 0 && cnLines.every((l) => !l.invoiceLineId && !l.debitNoteLineId)
  if (!amountNote) cnLines.forEach((cnLine, index) => {
    const line = cnLine.invoiceLineId ? byId.get(cnLine.invoiceLineId) : undefined
    if (!line) throw conflict(`${cn.code} names a line that is no longer on ${invoice.code}.`)
    const failure = checkCreditQuantity({
      invoiceQty: line.qty,
      creditedQty: (credited.get(line.id) ?? 0) / QTY_SCALE,
      requestedQty: cnLine.qty,
      index,
      label: line.description,
    })
    if (failure) throw ruleViolated(`${cn.code}: ${failure.message}`, failure.field)
    requested.set(line.id, quantityToMilli(cnLine.qty))
  })
  const totals = amountNote
    ? computeInvoiceTotals(cnLines.map((l) => ({ qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })))
    : priceCredit(invoice, lines, credited, requested)
  if (totals.totalHalalas <= 0) throw ruleViolated('This credit comes to SAR 0; there is nothing to credit.', 'lines')
  /* Whatever its lines say, no note takes the invoice's credits past the
   * invoice itself. */
  if ((await creditedSoFar(tx, invoice, { drafts: false, excludeId: cn.id })) + totals.totalHalalas > invoice.totalHalalas) {
    throw overCredit({ en: cn.code, ar: cn.code }, invoice.code, 'lines')
  }

  /* Reversing revenue sits under the same ceiling as issuing did — on the
   * invoice's RUNNING credit total, read under the invoice lock, so it cannot
   * be walked round by splitting one credit into several sub-ceiling notes. */
  requireApproval(principal, invoice.creditedHalalas + (await repo.pendingCreditTotal(tx, invoice.id)) + totals.totalHalalas)

  const orgRow = await repo.findOrgSeller(tx, invoice.orgId)
  /* ZATCA Phase 2: a signed 381 in the same ICV/PIH chain as the invoices, in
   * the profile of the invoice it corrects. Refusals first, before the lock. */
  const unit = zatca ? await zatca.unitForSigning(tx, invoice.orgId) : null
  const profile = (invoice.zatcaProfile as 'standard' | 'simplified' | null) ?? profileFor(invoice.buyerVatNumber)
  if (unit && profile === 'standard' && !invoice.buyerAddress) {
    throw ruleViolated(
      `A standard (B2B) credit note needs the buyer’s national address, and ${invoice.code} has none on record.`,
      'buyerAddress',
    )
  }
  if (!unit && !orgRow?.vatNumber) {
    throw ruleViolated(
      'This organization has no VAT registration number on file. Set it in organization settings before issuing credit notes.',
    )
  }

  /* A standard note of an onboarded org is not a tax document until ZATCA
   * clears it, so its effects wait for the clearance
   * (`accounting/credit-effects.ts`, applied by the queue). Every other note
   * applies now; its invoice transition is checked before any write. */
  const deferred = unit !== null && profile === 'standard'
  if (!deferred) {
    const preview = applyCreditToInvoice({
      status: invoice.status,
      totalHalalas: invoice.totalHalalas,
      paidHalalas: invoice.paidHalalas,
      creditedHalalas: invoice.creditedHalalas,
      creditAppliedHalalas: invoice.creditAppliedHalalas,
      creditTotalHalalas: totals.totalHalalas,
    })
    if (preview.nextStatus !== invoice.status) assertTransition('invoice', invoice.status, preview.nextStatus)
  }

  /* One clock read: the row's issued_at and the entry date agree. */
  const issuedAt = new Date()

  let zatcaSet: Partial<repo.CreditNoteInsert> = {}
  if (unit && zatca) {
    const { previousHash, icv } = await lockChain(tx, invoice.orgId)
    const position = ZatcaService.position({ icv, pih: pihOf(previousHash), issuedAt })
    let signed
    try {
      signed = zatca.sign(creditNoteDocument({ ...cn, ...totals }, cnLines, invoice, unit, position), unit)
    } catch (err) {
      if (err instanceof ZatcaTotalsError) throw ruleViolated(err.message)
      if (err instanceof QrValueTooLong) throw ruleViolated(err.message, 'sellerName')
      throw err
    }
    await advanceInvoiceChain(tx, invoice.orgId, signed.invoiceHash)
    zatcaSet = {
      hashPrev: previousHash,
      hashSelf: signed.invoiceHash,
      hashScheme: 'zatca',
      icv,
      signedXml: signed.xml,
      zatcaUuid: position.uuid,
      zatcaProfile: profile,
      zatcaStatus: profile === 'standard' ? 'pending_clearance' : 'pending_reporting',
      qrCode: signed.qr,
      zatcaMessages: { warnings: signed.warnings },
    }
  }

  const after = await repo.updateCreditNoteAtVersion(tx, cn.id, cn.version, {
    status: 'issued',
    issuedAt,
    issuedBy: principal.userId,
    subtotalHalalas: totals.subtotalHalalas,
    discountHalalas: totals.discountHalalas,
    taxHalalas: totals.taxHalalas,
    totalHalalas: totals.totalHalalas,
    /* Set by the effects below (now, or at clearance). */
    appliedToReceivableHalalas: 0,
    refundableHalalas: 0,
    sellerVatNumber: unit ? unit.vatNumber : (orgRow?.vatNumber as string),
    ...zatcaSet,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This credit note changed since you loaded it.')

  const effects = deferred ? null : await applyCreditNoteEffects(tx, principal, { invoice, note: after, meta })
  const noteNow = effects?.note ?? after

  await writeAudit(tx, {
    actor: principal,
    action: 'issue',
    entity: 'credit_note',
    entityId: after.id,
    before: cn,
    after: { ...noteNow, signedXml: noteNow.signedXml ? '[stored on the credit note]' : null },
    reason: deferred ? 'awaiting ZATCA clearance; its effects apply when it is cleared' : null,
    ...meta,
  })
  const submissionId =
    unit && zatca
      ? await zatca.enqueue(tx, {
          orgId: invoice.orgId,
          documentType: 'credit_note',
          documentId: after.id,
          egsUnitId: (unit as { id: string }).id,
          profile,
          issuedAt,
        })
      : null
  return {
    detail: { note: noteNow, lines: cnLines, refunds: [], move: await moveFactOf(tx, 'credit_note', noteNow.id) },
    submissionId,
    profile,
    id: after.id,
    orgId: after.orgId,
  }
}

/** Withdraws a draft. Touches neither the invoice nor the ledger. */
export async function cancelCreditNote(
  tx: Tx,
  principal: Principal,
  ref: string,
  meta: AuditMeta,
): Promise<CreditNoteDetail> {
  const cn = await loadCreditNote(tx, ref, { forUpdate: true })
  if (cn.status === 'cancelled') throw conflict('This credit note has already been cancelled.')
  assertTransition('creditNote', cn.status, 'cancelled', { allowSame: false })
  const after = await repo.updateCreditNoteAtVersion(tx, cn.id, cn.version, {
    status: 'cancelled',
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This credit note changed since you loaded it.')
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'credit_note',
    entityId: after.id,
    before: { status: cn.status },
    after: { status: after.status },
    reason: 'cancelled',
    ...meta,
  })
  return {
    note: after,
    lines: await repo.listCreditNoteLines(tx, after.id),
    refunds: [],
    move: await moveFactOf(tx, 'credit_note', after.id),
  }
}

/** Records a refund paid against an issued credit note: the remaining and
 *  collected checks, the approval ceiling on the invoice's running refund
 *  total, the `credit_note_refunds` row, and Dr Customer Refunds Payable /
 *  Cr cash. Shared by the counter refund and the card refund, which calls it
 *  once the gateway has confirmed. The caller owns the transaction and the
 *  idempotency guard. */
export async function recordCreditNoteRefund(
  tx: Tx,
  principal: Principal,
  creditNoteRef: string,
  /* `method` is free text here: the counter route has already narrowed it to
   * the contract's tender list, and a card refund records the gateway. */
  input: Omit<CreditNoteRefundCreate, 'method'> & { method: string },
  meta: AuditMeta,
  /* Halalas of the note that card refunds hold and the books do not show yet,
   * asked under the note's lock. */
  heldByCard?: (tx: Tx, creditNoteId: string) => Promise<number>,
): Promise<{ refund: CreditNoteRefundRecord; detail: CreditNoteDetail }> {
  const { invoice, cn } = await lockCreditNoteAndInvoice(tx, creditNoteRef)
  if (cn.status !== 'issued') {
    throw ruleViolated(`Only an issued credit note can be refunded — ${cn.code} is ${cn.status}.`, 'status')
  }
  const held = heldByCard ? await heldByCard(tx, cn.id) : 0
  const remaining = cn.refundableHalalas - cn.refundedHalalas - held
  if (remaining <= 0) {
    throw ruleViolated(
      held > 0
        ? `${cn.code} has nothing left to refund: ${sarString(held)} is being refunded to the card.`
        : `${cn.code} has nothing left to refund.`,
      'amountHalalas',
    )
  }
  const amount = input.amountHalalas ?? remaining
  if (amount > remaining) {
    throw ruleViolated(
      `${cn.code} has ${sarString(remaining)} left to refund; ${sarString(amount)} was requested.`,
      'amountHalalas',
    )
  }

  const refundedSoFar = await repo.refundedOnInvoice(tx, invoice.id)
  const failure = checkRefund({ refundHalalas: amount, collectedHalalas: invoice.paidHalalas - refundedSoFar })
  /* The contract names its own argument; the body field is amountHalalas. */
  if (failure) throw ruleViolated(failure.message, 'amountHalalas')

  /* Money out, under the approval ceiling, on the RUNNING total refunded
   * against this invoice across all of its notes, what card refunds hold of
   * this one, and this request. */
  requireApproval(principal, refundedSoFar + held + amount)

  const paidOn = input.paidOn ?? (await orgDay(tx, invoice.orgId))
  const refund = await repo.insertCreditNoteRefund(tx, {
    id: ulid(),
    orgId: principal.orgId,
    branchId: cn.branchId,
    creditNoteId: cn.id,
    invoiceId: invoice.id,
    paidOn,
    method: input.method,
    reference: input.reference ?? null,
    amountHalalas: amount,
    note: input.note ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!refund) throw notFound('Refund')

  const after = await repo.updateCreditNoteAtVersion(tx, cn.id, cn.version, {
    refundedHalalas: cn.refundedHalalas + amount,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This credit note changed since you loaded it.')
  /* F1-07: money leaves through the tender's journal as an outbound
   * `account_payments` row, matched against the note's refundable line. */
  const refundPartner = await partnerFor(tx, { orgId: invoice.orgId, customerId: invoice.customerId })
  const refundPayment = await recordAccountPayment(tx, principal, {
    paymentType: 'outbound',
    partnerType: 'customer',
    partnerRowId: refundPartner?.id ?? null,
    linePartnerId: refundPartner?.id ?? invoice.customerId,
    method: input.method,
    amountHalalas: amount,
    paymentDate: paidOn,
    memo: input.note ?? null,
    reference: input.reference ?? null,
    counterpart: { role: 'customerRefunds' },
    posting: {
      source: 'credit_note_refund',
      sourceId: refund.id,
      ref: cn.code,
      narration: `Refund against credit note ${cn.code} (${invoice.code})`,
      name: `Refund ${cn.code}`,
    },
    source: 'credit_note_refund',
    sourceId: refund.id,
  })
  const noteEntryId = await postedEntryIdOf(tx, 'credit_note', cn.id)
  if (noteEntryId) await matchLineAgainstEntries(tx, principal, refundPayment.counterpartLineId, [noteEntryId])
  await syncPaymentState(tx, 'credit_note', cn.id, {
    totalHalalas: after.totalHalalas,
    paidHalalas: after.refundedHalalas,
    creditAppliedHalalas: after.appliedToReceivableHalalas,
  })

  await writeAudit(tx, {
    actor: principal,
    action: 'pay',
    entity: 'credit_note',
    entityId: cn.id,
    before: { refundedHalalas: cn.refundedHalalas },
    after: { refundId: refund.id, refundedHalalas: after.refundedHalalas },
    reason: input.note ?? 'refund',
    ...meta,
  })

  return { refund, detail: await creditNoteDetail(tx, after) }
}

/** An invoice's credit notes and what is still creditable on it. The figures
 *  count ISSUED notes only; a draft reserves nothing. */
export async function invoiceCreditNotes(tx: Tx, ref: string) {
  const invoice = await loadInvoice(tx, ref)
  const { notes, lines: allLines, refunds: allRefunds } = await repo.listCreditNotesOfInvoice(tx, invoice.id)
  const lines = await repo.listInvoiceLines(tx, invoice.id)
  const credited = await repo.creditedByLine(tx, invoice.id)
  const noteMoves = await moveFactsOf(tx, 'credit_note', notes.map((n) => n.id))
  return {
    notes: notes.map(
      (note): CreditNoteDetail => ({
        note,
        lines: allLines.filter((l) => l.creditNoteId === note.id),
        refunds: allRefunds.filter((r) => r.creditNoteId === note.id),
        move: noteMoves.get(note.id),
      }),
    ),
    creditable: {
      totalHalalas: invoice.totalHalalas,
      creditedHalalas: invoice.creditedHalalas,
      creditAppliedHalalas: invoice.creditAppliedHalalas,
      remainingCreditableHalalas: invoice.totalHalalas - invoice.creditedHalalas,
      balanceHalalas:
        invoice.status === 'cancelled' ? 0 : invoice.totalHalalas - invoice.paidHalalas - invoice.creditAppliedHalalas,
      lines: lines.map((line) => {
        const creditedMilli = credited.get(line.id) ?? 0
        return {
          invoiceLineId: line.id,
          qty: line.qty,
          creditedQty: creditedMilli / QTY_SCALE,
          remainingQty: (quantityToMilli(line.qty) - creditedMilli) / QTY_SCALE,
        }
      }),
    },
  }
}

/** One page of credit notes, the running totals each note's standing is
 *  judged against (per invoice, or per debit note for a reversal), and the
 *  scope-wide summary. */
export async function creditNotePage(tx: Tx, query: CreditNoteListQuery) {
  const { total, notes } = await repo.pageCreditNotes(tx, query)
  const invoiceIds = [...new Set(notes.flatMap((note) => (note.invoiceId ? [note.invoiceId] : [])))]
  const debitNoteIds = [...new Set(notes.flatMap((note) => (note.debitNoteId ? [note.debitNoteId] : [])))]
  const running = new Map([
    ...(await repo.runningTotalsOfInvoices(tx, invoiceIds)),
    ...(await repo.runningTotalsOfDebitNotes(tx, debitNoteIds)),
  ])
  const runningOf = (note: CreditNoteRecord) =>
    running.get(note.invoiceId ? `invoice:${note.invoiceId}` : `debit_note:${note.debitNoteId}`) ?? {
      credited: 0,
      refunded: 0,
    }
  return { total, notes, runningOf, summary: await repo.creditNoteSummary(tx) }
}

/* ============================================================ ZATCA QR */

/** One TLV value's ceiling: ZATCA Phase-1 gives the length a single byte. */
const ZATCA_TLV_MAX_VALUE_BYTES = 255

/** ZATCA **Phase-1** (simplified tax invoice) QR payload, base64-encoded: the
 *  five tags — 1 seller name, 2 seller VAT number, 3 timestamp (ISO-8601),
 *  4 invoice total with VAT, 5 VAT total — in that order.
 *
 *  Per field: a 1-byte tag, a 1-byte length (the value's UTF-8 BYTE length),
 *  then the value. A value over 255 bytes is refused, not truncated and not
 *  given a multi-byte length: a long-form length is outside the Phase-1
 *  format, and truncating would silently change the seller's legal name. Only
 *  tag 1 can realistically overflow (an Arabic name up to ~400 bytes), so it is
 *  a 422 the owner can act on; any other tag overflowing is an invariant
 *  breaking, a plain Error.
 *
 *  Tag 1 is the SELLER's name (it once read the customer's). Tag 3 is
 *  `issuedAt` — the instant stored as issued_at — never a fresh clock read. */
export function zatcaQr(invoice: InvoiceRow, seller: { name: string; vatNumber: string }, issuedAt: Date): string {
  const fields: [number, string][] = [
    [1, seller.name],
    [2, seller.vatNumber],
    [3, issuedAt.toISOString()],
    [4, (invoice.totalHalalas / 100).toFixed(2)],
    [5, (invoice.taxHalalas / 100).toFixed(2)],
  ]
  const parts = fields.map(([tag, value]) => {
    const bytes = Buffer.from(value, 'utf8')
    if (bytes.length > ZATCA_TLV_MAX_VALUE_BYTES) {
      if (tag === 1) {
        throw ruleViolated(
          `The organization name is ${bytes.length} bytes in UTF-8; the ZATCA QR code carries at most ${ZATCA_TLV_MAX_VALUE_BYTES}. Shorten it in organization settings before issuing invoices.`,
          'sellerName',
        )
      }
      throw new Error(`ZATCA QR tag ${tag} is ${bytes.length} bytes; the TLV length byte holds at most ${ZATCA_TLV_MAX_VALUE_BYTES}.`)
    }
    /* Safe as one byte now: the length is guaranteed ≤ 255 above. */
    return Buffer.concat([Buffer.from([tag, bytes.length]), bytes])
  })
  return Buffer.concat(parts).toString('base64')
}
