/** Debit notes (ZATCA 383): the rules.
 *
 *  A debit note adds charges to an issued invoice as its own receivable
 *  (`entities/debitNote.ts` says why): it carries its own total and
 *  `paidHalalas`, and the invoice it references is never modified. A credit
 *  note can reverse it, in whole or in part; that note's quantities are
 *  checked against the debit note's lines, not the invoice's.
 *
 *  Each use case takes the caller's `tx` (opened by `withTenant()` in the
 *  route) and returns records; the route presents them. Queries live in
 *  `debit-notes.repository.ts`.
 *
 *  Approval ceilings are applied to running totals, so a role cannot bill,
 *  reverse or refund more than its ceiling by splitting one amount into
 *  several notes.
 *
 *  Lock order: invoice FOR UPDATE → debit_note FOR UPDATE → credit_note FOR
 *  UPDATE → INV-CHAIN → chart_of_accounts → JE sequence
 *  (`db/document-sequences.ts`).
 */
import { ulid } from 'ulid'
import {
  INVOICE_CREDITABLE_STATUSES,
  QTY_SCALE,
  STORE_CREDIT_METHOD,
  type CreditNoteRefundCreate,
  type DebitNoteCreate,
  type DebitNotePaymentCreate,
  type DebitNoteReversalCreate,
} from '@salis/contract'
import { checkCreditQuantity, checkRefund, computeCreditNoteTotals, computeInvoiceTotals, quantityToMilli } from '@salis/contract/rules'
import { applyDebitReversalEffects } from '../../accounting/credit-effects'
import { postedEntryIdOf } from '../../accounting/posting'
import { recordAccountPayment } from '../../accounting/account-payments'
import { matchLineAgainstEntries } from '../../accounting/reconcile'
import { moveFactOf, moveFactsOf, syncPaymentState, type MoveFacts } from '../../accounting/document-postings'
import { inheritedLineTaxIds, prepareDocumentLines } from '../../accounting/taxes'
import { documentReceivable, partnerFor } from '../../accounting/accounts'
import { writeAudit } from '../../audit/audit'
import { advanceInvoiceChain, lockChain, nextDocumentCode } from '../../db/document-sequences'
import type { Principal, Tx } from '../../db/tenant'
import type { RequestMeta } from '../../http/context'
import { badRequest, conflict, notFound, ruleViolated } from '../../http/errors'
import { count, sarString } from '../../present'
import { requireApproval } from '../../security/permissions'
import { keepRefundAsCredit, lockForGrant } from '../customer-wallet/customer-wallet.service'
import { assertTransition } from '../../writers/writers'
import { pihOf } from '../../zatca/chain'
import { creditNoteDocument, debitNoteDocument, postDebitNote, profileFor, ZatcaService } from '../../zatca/service'
import { zatcaShareable } from '../../zatca/share'
import { ZatcaTotalsError } from '../../zatca/ubl'
import { QrValueTooLong } from '../../zatca/xades'
import {
  creditNoteDetail,
  creditNoteLinesOf,
  loadCreditNote,
  loadInvoice,
  type CreditNoteDetail,
  type CreditNoteLineRecord,
  type CreditNoteRecord,
  type CreditNoteRefundRecord,
} from '../invoices/invoices.service'
import * as repo from './debit-notes.repository'
import type { DebitNoteLineRecord, DebitNotePaymentRecord, DebitNoteRecord } from './debit-notes.repository'

export type { DebitNoteLineRecord, DebitNotePaymentRecord, DebitNoteRecord } from './debit-notes.repository'

/** Request facts for the audit trail; empty when no request is behind the call. */
export type AuditMeta = Partial<RequestMeta>

type Profile = 'standard' | 'simplified'

/** A debit note with everything its wire shape shows. `move` is absent where
 *  the route has always answered without one (a fresh draft, a cancel). */
export interface DebitNoteDetail {
  note: DebitNoteRecord
  lines: DebitNoteLineRecord[]
  payments: DebitNotePaymentRecord[]
  move?: MoveFacts
}

/** The invoice states a debit note may be raised against: issued, a tax
 *  document (not awaiting clearance or rejected), and not voided or fully
 *  reversed. A paid invoice may take one — that is the case a separate
 *  receivable exists for. The contract's creditable list: the same states. */
const DEBITABLE_STATUSES: readonly string[] = INVOICE_CREDITABLE_STATUSES

/* ================================================================ loading */

export async function loadDebitNote(
  tx: Tx,
  ref: string,
  options: { forUpdate?: boolean } = {},
): Promise<DebitNoteRecord> {
  const row = await repo.findDebitNote(tx, ref, options.forUpdate ?? false)
  /* Another tenant's note is invisible under RLS: 404, never 403. */
  if (!row) throw notFound('Debit note')
  return row
}

/** A note with its lines, payments and posted move. */
export async function debitNoteDetail(tx: Tx, note: DebitNoteRecord): Promise<DebitNoteDetail> {
  return {
    note,
    lines: await repo.listDebitNoteLines(tx, note.id),
    payments: await repo.listDebitNotePayments(tx, note.id),
    move: await moveFactOf(tx, 'debit_note', note.id),
  }
}

/** The answer to an issue: the note as issued, its lines, no payments yet,
 *  and its move. `ref` re-reads the note (after a clearance attempt). */
export async function issuedDebitNoteDetail(
  tx: Tx,
  issued: { note: DebitNoteRecord; lines: DebitNoteLineRecord[] },
  options: { reload?: boolean } = {},
): Promise<DebitNoteDetail> {
  const note = options.reload ? await loadDebitNote(tx, issued.note.id) : issued.note
  return { note, lines: issued.lines, payments: [], move: await moveFactOf(tx, 'debit_note', note.id) }
}

/** The answer to an issued reversal, the same way. */
export async function issuedReversalDetail(
  tx: Tx,
  issued: { note: CreditNoteRecord; lines: CreditNoteLineRecord[] },
  options: { reload?: boolean } = {},
): Promise<CreditNoteDetail> {
  const note = options.reload ? await loadCreditNote(tx, issued.note.id) : issued.note
  return { note, lines: issued.lines, refunds: [], move: await moveFactOf(tx, 'credit_note', note.id) }
}

function assertDebitable(invoice: { code: string; status: string; issuedAt: Date | null }): void {
  if (!DEBITABLE_STATUSES.includes(invoice.status)) {
    throw ruleViolated(
      `A debit note can only add to an issued tax invoice — ${invoice.code} is ${invoice.status}.`,
      'status',
    )
  }
  if (!invoice.issuedAt) {
    throw ruleViolated(`${invoice.code} has no issue date on record, so it cannot be referenced by a debit note.`, 'status')
  }
}

/** What a document needs before it can be issued: the EGS unit that signs it
 *  (when this deployment has ZATCA and the org is onboarded), the profile,
 *  and a VAT number from one or the other. */
async function issuingContext(
  tx: Tx,
  zatca: ZatcaService | undefined,
  orgId: string,
  invoice: { code: string; buyerAddress: unknown },
  profile: Profile,
  what: 'debit note' | 'credit note',
) {
  const unit = zatca ? await zatca.unitForSigning(tx, orgId) : null
  if (unit && profile === 'standard' && !invoice.buyerAddress) {
    throw ruleViolated(
      `A standard (B2B) ${what} needs the buyer’s national address, and ${invoice.code} has none on record.`,
      'buyerAddress',
    )
  }
  const orgVatNumber = await repo.findOrgVatNumber(tx, orgId)
  if (!unit && !orgVatNumber) {
    throw ruleViolated(
      `This organization has no VAT registration number on file. Set it in organization settings before issuing ${what}s.`,
    )
  }
  return { unit, sellerVatNumber: unit ? unit.vatNumber : (orgVatNumber as string) }
}

/** Signs a document into the org's ICV/PIH chain and returns the columns
 *  that record it. */
async function signIntoChain(
  tx: Tx,
  zatca: ZatcaService,
  unit: NonNullable<Awaited<ReturnType<ZatcaService['unitForSigning']>>>,
  orgId: string,
  profile: Profile,
  issuedAt: Date,
  documentOf: (position: ReturnType<typeof ZatcaService.position>) => Parameters<ZatcaService['sign']>[0],
) {
  const { previousHash, icv } = await lockChain(tx, orgId)
  const position = ZatcaService.position({ icv, pih: pihOf(previousHash), issuedAt })
  let signed
  try {
    signed = zatca.sign(documentOf(position), unit)
  } catch (err) {
    if (err instanceof ZatcaTotalsError) throw ruleViolated(err.message)
    if (err instanceof QrValueTooLong) throw ruleViolated(err.message, 'sellerName')
    throw err
  }
  await advanceInvoiceChain(tx, orgId, signed.invoiceHash)
  return {
    hashPrev: previousHash,
    hashSelf: signed.invoiceHash,
    hashScheme: 'zatca',
    icv,
    signedXml: signed.xml,
    qrCode: signed.qr,
    zatcaUuid: position.uuid,
    zatcaProfile: profile,
    zatcaStatus: profile === 'standard' ? 'pending_clearance' : 'pending_reporting',
    zatcaMessages: { warnings: signed.warnings },
  }
}

/* ============================================================ debit notes */

/** A draft, priced here from the request's quantities and net unit prices;
 *  no figure the client sends is a total. */
export async function createDebitNote(
  tx: Tx,
  principal: Principal,
  invoiceRef: string,
  input: DebitNoteCreate,
  meta: AuditMeta,
): Promise<DebitNoteDetail> {
  const invoice = await loadInvoice(tx, invoiceRef)
  assertDebitable(invoice)
  const totals = computeInvoiceTotals(
    input.lines.map((l) => ({ qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })),
    0,
  )
  const dnId = ulid()
  const dn = await repo.insertDebitNote(tx, {
    id: dnId,
    orgId: invoice.orgId,
    /* The invoice's branch: the note belongs with the document it adds to,
     * and r_branch then shows both or neither. */
    branchId: invoice.branchId,
    code: await nextDocumentCode(tx, 'DN', { yearly: true }),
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
  if (!dn) throw notFound('Debit note')
  const lineTaxIds = await prepareDocumentLines(tx, principal, input.lines)
  const lines = await repo.insertDebitNoteLines(
    tx,
    input.lines.map((line, index) => ({
      id: ulid(),
      orgId: invoice.orgId,
      branchId: invoice.branchId,
      debitNoteId: dnId,
      description: line.description,
      descriptionAr: line.descriptionAr ?? null,
      kind: line.kind,
      qty: line.qty,
      unitPriceHalalas: line.unitPriceHalalas,
      partSku: line.partSku ?? null,
      taxId: lineTaxIds[index] as string,
      incomeAccountId: line.incomeAccountId ?? null,
      sort: index,
      createdBy: principal.userId,
      updatedBy: principal.userId,
    })),
  )
  await writeAudit(tx, {
    actor: principal,
    action: 'create',
    entity: 'debit_note',
    entityId: dnId,
    after: dn,
    reason: `against ${invoice.code}: ${input.reason}`,
    ...meta,
  })
  return { note: dn, lines: lines.sort((a, b) => a.sort - b.sort), payments: [] }
}

/** An invoice's debit notes, and the total of the issued ones. */
export async function invoiceDebitNotes(tx: Tx, invoiceRef: string) {
  const invoice = await loadInvoice(tx, invoiceRef)
  const notes = await repo.listDebitNotesOfInvoice(tx, invoice.id)
  const moveOf = await moveFactsOf(tx, 'debit_note', notes.map((n) => n.id))
  const details: DebitNoteDetail[] = []
  for (const note of notes) {
    details.push({
      note,
      lines: await repo.listDebitNoteLines(tx, note.id),
      payments: await repo.listDebitNotePayments(tx, note.id),
      move: moveOf.get(note.id),
    })
  }
  return {
    invoice,
    details,
    debitedHalalas: notes.filter((n) => n.status === 'issued').reduce((s, n) => s + count(n.totalHalalas), 0),
  }
}

export interface IssuedDebitNote {
  note: DebitNoteRecord
  lines: DebitNoteLineRecord[]
  submissionId: string | null
  profile: Profile
}

/** The note becomes a tax document: signed and chained when the org is
 *  onboarded, and posted — unless it is a standard note awaiting clearance,
 *  which the queue posts when ZATCA clears it. Billing more commits an
 *  amount, so the invoice's running debit total is held to the issuer's
 *  ceiling, read under the invoice lock. */
export async function issueDebitNote(
  tx: Tx,
  principal: Principal,
  ref: string,
  ctx: { zatca?: ZatcaService; meta: AuditMeta },
): Promise<IssuedDebitNote> {
  const { zatca, meta } = ctx
  const probe = await loadDebitNote(tx, ref)
  const invoice = await loadInvoice(tx, probe.invoiceId, { forUpdate: true })
  const dn = await loadDebitNote(tx, probe.id, { forUpdate: true })
  if (dn.status === 'issued') throw conflict('This debit note has already been issued.')
  assertTransition('debitNote', dn.status, 'issued', { allowSame: false })
  assertDebitable(invoice)

  const lines = await repo.listDebitNoteLines(tx, dn.id)
  const totals = computeInvoiceTotals(lines.map((l) => ({ qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })), 0)
  if (totals.totalHalalas !== dn.totalHalalas) {
    throw conflict(`${dn.code}'s lines come to ${totals.totalHalalas} halalas, not the ${dn.totalHalalas} it was drafted at.`)
  }
  requireApproval(principal, (await repo.issuedDebitTotal(tx, invoice.id)) + totals.totalHalalas)

  const profile = (invoice.zatcaProfile as Profile | null) ?? profileFor(invoice.buyerVatNumber)
  const { unit, sellerVatNumber } = await issuingContext(tx, zatca, invoice.orgId, invoice, profile, 'debit note')

  const issuedAt = new Date()
  const zatcaSet =
    unit && zatca
      ? await signIntoChain(tx, zatca, unit, invoice.orgId, profile, issuedAt, (position) =>
          debitNoteDocument(dn, lines, invoice, unit, position),
        )
      : {}

  const after = await repo.updateDebitNoteAtVersion(tx, dn.id, dn.version, {
    status: 'issued',
    issuedAt,
    issuedBy: principal.userId,
    sellerVatNumber,
    ...zatcaSet,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This debit note changed since you loaded it.')

  if (after.zatcaStatus !== 'pending_clearance') {
    await postDebitNote(tx, { ...principal, branchId: after.branchId }, after)
  }

  const submissionId =
    unit && zatca
      ? await zatca.enqueue(tx, {
          orgId: invoice.orgId,
          documentType: 'debit_note',
          documentId: after.id,
          egsUnitId: unit.id,
          profile,
          issuedAt,
        })
      : null

  await writeAudit(tx, {
    actor: principal,
    action: 'issue',
    entity: 'debit_note',
    entityId: after.id,
    before: dn,
    after: { ...after, signedXml: after.signedXml ? '[stored on the debit note]' : null },
    ...meta,
  })
  return { note: after, lines, submissionId, profile }
}

/** Withdraw a draft. An issued note is final (422 from the lifecycle table). */
export async function cancelDebitNote(
  tx: Tx,
  principal: Principal,
  ref: string,
  meta: AuditMeta,
): Promise<DebitNoteDetail> {
  const dn = await loadDebitNote(tx, ref, { forUpdate: true })
  if (dn.status === 'cancelled') throw conflict('This debit note is already cancelled.')
  assertTransition('debitNote', dn.status, 'cancelled', { allowSame: false })
  const after = await repo.updateDebitNoteAtVersion(tx, dn.id, dn.version, {
    status: 'cancelled',
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This debit note changed since you loaded it.')
  await writeAudit(tx, {
    actor: principal,
    action: 'transition',
    entity: 'debit_note',
    entityId: dn.id,
    before: { status: dn.status },
    after: { status: 'cancelled' },
    ...meta,
  })
  return { note: after, lines: await repo.listDebitNoteLines(tx, dn.id), payments: [] }
}

/** Money received against an issued, shareable note. The row lock makes two
 *  concurrent payments safe: the second re-reads a balance that already
 *  includes the first. Collecting turns the receivable into cash; revenue was
 *  recognised when the note was posted. */
export async function payDebitNote(
  tx: Tx,
  principal: Principal,
  ref: string,
  input: DebitNotePaymentCreate,
  meta: AuditMeta,
): Promise<{ payment: DebitNotePaymentRecord; paidOn: string; amount: number; detail: DebitNoteDetail }> {
  const dn = await loadDebitNote(tx, ref, { forUpdate: true })
  if (dn.status !== 'issued') {
    throw ruleViolated(`Only an issued debit note takes a payment — ${dn.code} is ${dn.status}.`, 'status')
  }
  if (!zatcaShareable(dn)) {
    throw ruleViolated(
      dn.zatcaStatus === 'rejected'
        ? `ZATCA rejected ${dn.code}; it is not a tax document and takes no payment.`
        : `${dn.code} is awaiting ZATCA clearance and cannot take a payment until it is cleared.`,
      'status',
    )
  }
  const balance = dn.totalHalalas - dn.paidHalalas - dn.creditAppliedHalalas
  if (balance <= 0) throw ruleViolated(`${dn.code} is already paid in full.`, 'amountHalalas')
  const amount = input.amountHalalas ?? balance
  if (amount > balance) {
    throw ruleViolated(`${dn.code} has ${sarString(balance)} outstanding; ${sarString(amount)} was offered.`, 'amountHalalas')
  }

  const paidOn = input.paidOn ?? new Date().toISOString().slice(0, 10)
  const payment = await repo.insertDebitNotePayment(tx, {
    id: ulid(),
    orgId: dn.orgId,
    branchId: dn.branchId,
    debitNoteId: dn.id,
    paidOn,
    method: input.method,
    reference: input.reference ?? null,
    amountHalalas: amount,
    note: input.note ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!payment) throw notFound('Payment')
  const after = await repo.updateDebitNoteAtVersion(tx, dn.id, dn.version, {
    paidHalalas: dn.paidHalalas + amount,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This debit note changed since you loaded it.')
  /* F1-07: an inbound `account_payments` row, in the tender's journal through
   * its payment method line; its receivable line is matched against the
   * note's. F1-05: it credits the receivable the note's own posting debited. */
  const partner = await partnerFor(tx, { orgId: dn.orgId, customerId: dn.customerId })
  const receivable = await documentReceivable(tx, dn.orgId, 'debit_note', dn.id)
  const notePrincipal = { ...principal, branchId: dn.branchId }
  const recorded = await recordAccountPayment(tx, notePrincipal, {
    paymentType: 'inbound',
    partnerType: 'customer',
    partnerRowId: partner?.id ?? null,
    linePartnerId: partner?.id ?? dn.customerId,
    method: input.method,
    amountHalalas: amount,
    paymentDate: paidOn,
    memo: input.note ?? null,
    reference: input.reference ?? null,
    counterpart: receivable,
    posting: {
      source: 'debit_note_payment',
      sourceId: payment.id,
      ref: dn.code,
      narration: `Payment received against debit note ${dn.code}`,
      name: `Payment ${dn.code}`,
    },
    source: 'debit_note_payment',
    sourceId: payment.id,
  })
  const noteEntryId = await postedEntryIdOf(tx, 'debit_note', dn.id)
  if (noteEntryId) await matchLineAgainstEntries(tx, notePrincipal, recorded.counterpartLineId, [noteEntryId])
  await syncPaymentState(tx, 'debit_note', dn.id, {
    totalHalalas: after.totalHalalas,
    paidHalalas: after.paidHalalas,
    creditAppliedHalalas: after.creditAppliedHalalas,
  })
  await writeAudit(tx, {
    actor: principal,
    action: 'pay',
    entity: 'debit_note',
    entityId: dn.id,
    before: { paidHalalas: dn.paidHalalas },
    after: { paidHalalas: after.paidHalalas, paymentId: payment.id },
    reason: input.note ?? null,
    ...meta,
  })
  return { payment, paidOn, amount, detail: await debitNoteDetail(tx, after) }
}

/* ================================================= reversal by credit note */

/** Prices a reversal of `requested` on top of `reversed`, by cumulative
 *  differencing against the debit note's own figures — as an invoice credit
 *  is priced (`computeCreditNoteTotals`), so several partial reversals can
 *  never add up to more than the debit note. */
function priceReversal(
  dn: DebitNoteRecord,
  lines: readonly DebitNoteLineRecord[],
  reversed: ReadonlyMap<string, number>,
  requested: ReadonlyMap<string, number>,
) {
  const header = {
    subtotalHalalas: dn.subtotalHalalas,
    discountHalalas: dn.discountHalalas,
    taxHalalas: dn.taxHalalas,
    totalHalalas: dn.totalHalalas,
  }
  const at = (extra: ReadonlyMap<string, number> | null) =>
    lines.map((line) => ({
      qty: ((reversed.get(line.id) ?? 0) + (extra?.get(line.id) ?? 0)) / QTY_SCALE,
      unitPriceHalalas: line.unitPriceHalalas,
    }))
  return computeCreditNoteTotals(header, at(null), at(requested))
}

function assertReversible(dn: DebitNoteRecord): void {
  if (dn.status !== 'issued') {
    throw ruleViolated(`Only an issued debit note can be reversed — ${dn.code} is ${dn.status}.`, 'status')
  }
  if (!zatcaShareable(dn)) {
    throw ruleViolated(`${dn.code} is not a cleared tax document yet, so it cannot be reversed.`, 'status')
  }
}

/** Which lines, and how much of each, in thousandths. Without a list, every
 *  line's unreversed remainder. */
function requestedQuantities(
  dn: DebitNoteRecord,
  lines: readonly DebitNoteLineRecord[],
  reversed: ReadonlyMap<string, number>,
  wanted: readonly { debitNoteLineId: string; qty: number }[] | undefined,
): Map<string, number> {
  const requested = new Map<string, number>()
  if (!wanted) {
    for (const line of lines) {
      const remaining = quantityToMilli(line.qty) - (reversed.get(line.id) ?? 0)
      if (remaining > 0) requested.set(line.id, remaining)
    }
    if (requested.size === 0) throw ruleViolated(`${dn.code} has nothing left to reverse.`, 'lines')
    return requested
  }
  const byId = new Map(lines.map((l) => [l.id, l]))
  wanted.forEach((want, index) => {
    const line = byId.get(want.debitNoteLineId)
    if (!line) throw badRequest(`That line is not on ${dn.code}.`, `lines.${index}.debitNoteLineId`)
    const failure = checkCreditQuantity({
      invoiceQty: line.qty,
      creditedQty: (reversed.get(line.id) ?? 0) / QTY_SCALE,
      requestedQty: want.qty,
      index,
      label: line.description,
    })
    if (failure) throw ruleViolated(failure.message, failure.field)
    requested.set(line.id, quantityToMilli(want.qty))
  })
  return requested
}

/** A draft reversal. Nothing is reserved by a draft; it is re-validated and
 *  re-priced at issue. */
export async function createReversal(
  tx: Tx,
  principal: Principal,
  debitNoteRef: string,
  input: DebitNoteReversalCreate,
  meta: AuditMeta,
): Promise<CreditNoteDetail> {
  const dn = await loadDebitNote(tx, debitNoteRef)
  assertReversible(dn)
  const lines = await repo.listDebitNoteLines(tx, dn.id)
  const reversed = await repo.reversedByLine(tx, dn.id)
  const requested = requestedQuantities(dn, lines, reversed, input.lines)
  const totals = priceReversal(dn, lines, reversed, requested)
  if (totals.totalHalalas <= 0) throw ruleViolated('This reversal comes to SAR 0; there is nothing to credit.', 'lines')

  const cnId = ulid()
  const cn = await repo.insertCreditNote(tx, {
    id: cnId,
    orgId: dn.orgId,
    branchId: dn.branchId,
    code: await nextDocumentCode(tx, 'CN', { yearly: true }),
    debitNoteId: dn.id,
    debitNoteCode: dn.code,
    debitNoteIssuedAt: dn.issuedAt as Date,
    customerId: dn.customerId,
    customerName: dn.customerName,
    status: 'draft',
    reasonCode: input.reasonCode,
    reason: input.reason,
    subtotalHalalas: totals.subtotalHalalas,
    discountHalalas: totals.discountHalalas,
    taxHalalas: totals.taxHalalas,
    totalHalalas: totals.totalHalalas,
    buyerVatNumber: dn.buyerVatNumber,
    notes: input.notes ?? null,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })
  if (!cn) throw notFound('Credit note')
  const byId = new Map(lines.map((l) => [l.id, l]))
  /* F1-06: the reversal's lines carry the tax and income account of the
   * debit-note lines they reverse. */
  const reversedTaxIds = await inheritedLineTaxIds(
    tx,
    principal,
    [...requested.keys()].map((lineId) => (byId.get(lineId) as DebitNoteLineRecord).taxId),
  )
  const reversedTaxByLine = new Map([...requested.keys()].map((lineId, i) => [lineId, reversedTaxIds[i] as string]))
  const cnLines = await repo.insertCreditNoteLines(
    tx,
    [...requested.entries()].map(([lineId, milli], index) => {
      const line = byId.get(lineId) as DebitNoteLineRecord
      return {
        id: ulid(),
        orgId: dn.orgId,
        branchId: dn.branchId,
        creditNoteId: cnId,
        debitNoteLineId: lineId,
        description: line.description,
        descriptionAr: line.descriptionAr,
        kind: line.kind,
        qty: milli / QTY_SCALE,
        unitPriceHalalas: line.unitPriceHalalas,
        taxId: reversedTaxByLine.get(lineId) as string,
        incomeAccountId: line.incomeAccountId ?? null,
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
    reason: `reversing ${dn.code}: ${input.reason}`,
    ...meta,
  })
  return { note: cn, lines: cnLines.sort((a, b) => a.sort - b.sort), refunds: [] }
}

/** A debit note's reversals, with how much of it they credited. */
export async function debitNoteReversals(tx: Tx, debitNoteRef: string) {
  const debitNote = await loadDebitNote(tx, debitNoteRef)
  const notes = await repo.listReversalsOfDebitNote(tx, debitNote.id)
  const details: CreditNoteDetail[] = []
  for (const note of notes) details.push(await creditNoteDetail(tx, note))
  return { debitNote, details }
}

export interface IssuedReversal {
  note: CreditNoteRecord
  lines: CreditNoteLineRecord[]
  submissionId: string | null
  profile: Profile
}

/** A reversal becomes a tax document. A standard reversal is not one until
 *  ZATCA clears it; its effects wait, as a standard invoice credit's do. The
 *  ceiling applies to everything credited on the debit note so far, pending
 *  reversals included. */
export async function issueReversal(
  tx: Tx,
  principal: Principal,
  ref: string,
  ctx: { zatca?: ZatcaService; meta: AuditMeta },
): Promise<IssuedReversal> {
  const { zatca, meta } = ctx
  const head = await loadCreditNote(tx, ref)
  /* Lock order: the debit note, then the credit note (as the queue takes
   * them when it applies a cleared reversal). */
  const dn = await loadDebitNote(tx, head.debitNoteId as string, { forUpdate: true })
  const cn = await loadCreditNote(tx, head.id, { forUpdate: true })
  if (cn.status === 'issued') throw conflict('This credit note has already been issued.')
  assertTransition('creditNote', cn.status, 'issued', { allowSame: false })
  assertReversible(dn)

  const lines = await repo.listDebitNoteLines(tx, dn.id)
  const cnLines = await creditNoteLinesOf(tx, cn.id)
  const reversed = await repo.reversedByLine(tx, dn.id, cn.id)
  const requested = requestedQuantities(
    dn,
    lines,
    reversed,
    cnLines.map((l) => ({ debitNoteLineId: l.debitNoteLineId as string, qty: l.qty })),
  )
  const totals = priceReversal(dn, lines, reversed, requested)
  if (totals.totalHalalas <= 0) throw ruleViolated('This reversal comes to SAR 0; there is nothing to credit.', 'lines')
  requireApproval(principal, dn.creditedHalalas + (await repo.pendingReversalTotal(tx, dn.id)) + totals.totalHalalas)

  const invoice = await loadInvoice(tx, dn.invoiceId)
  const profile =
    (dn.zatcaProfile as Profile | null) ?? (invoice.zatcaProfile as Profile | null) ?? profileFor(invoice.buyerVatNumber)
  const { unit, sellerVatNumber } = await issuingContext(tx, zatca, dn.orgId, invoice, profile, 'credit note')
  const deferred = unit !== null && profile === 'standard'

  const issuedAt = new Date()
  const zatcaSet =
    unit && zatca
      ? await signIntoChain(tx, zatca, unit, dn.orgId, profile, issuedAt, (position) =>
          creditNoteDocument({ ...cn, ...totals }, cnLines, { ...invoice, zatcaProfile: profile }, unit, position),
        )
      : {}

  const after = await repo.updateCreditNoteAtVersion(tx, cn.id, cn.version, {
    status: 'issued',
    issuedAt,
    issuedBy: principal.userId,
    subtotalHalalas: totals.subtotalHalalas,
    discountHalalas: totals.discountHalalas,
    taxHalalas: totals.taxHalalas,
    totalHalalas: totals.totalHalalas,
    appliedToReceivableHalalas: 0,
    refundableHalalas: 0,
    sellerVatNumber,
    ...zatcaSet,
    updatedBy: principal.userId,
  })
  if (!after) throw conflict('This credit note changed since you loaded it.')

  const effects = deferred
    ? null
    : await applyDebitReversalEffects(tx, { ...principal, branchId: dn.branchId }, { debitNote: dn, note: after, meta })
  const noteNow = effects?.note ?? after

  const submissionId =
    unit && zatca
      ? await zatca.enqueue(tx, {
          orgId: dn.orgId,
          documentType: 'credit_note',
          documentId: after.id,
          egsUnitId: unit.id,
          profile,
          issuedAt,
        })
      : null
  await writeAudit(tx, {
    actor: principal,
    action: 'issue',
    entity: 'credit_note',
    entityId: after.id,
    before: cn,
    after: { ...noteNow, signedXml: noteNow.signedXml ? '[stored on the credit note]' : null },
    reason: `reversing ${dn.code}${deferred ? '; its effects apply when ZATCA clears it' : ''}`,
    ...meta,
  })
  return { note: noteNow, lines: cnLines, submissionId, profile }
}

/** Pay back (part of) a reversal's refundable amount: money collected on THIS
 *  debit note, less what has been paid back against any of its reversals —
 *  never the invoice's money. The ceiling applies to the running refunded
 *  total on the debit note. */
export async function refundReversal(
  tx: Tx,
  principal: Principal,
  ref: string,
  input: CreditNoteRefundCreate,
  meta: AuditMeta,
): Promise<{ refund: CreditNoteRefundRecord; detail: CreditNoteDetail }> {
  const head = await loadCreditNote(tx, ref)
  const dn = await loadDebitNote(tx, head.debitNoteId as string, { forUpdate: true })
  const cn = await loadCreditNote(tx, head.id, { forUpdate: true })
  if (cn.status !== 'issued') {
    throw ruleViolated(`Only an issued credit note can be refunded — ${cn.code} is ${cn.status}.`, 'status')
  }
  const remaining = cn.refundableHalalas - cn.refundedHalalas
  if (remaining <= 0) throw ruleViolated(`${cn.code} has nothing left to refund.`, 'amountHalalas')
  const amount = input.amountHalalas ?? remaining
  if (amount > remaining) {
    throw ruleViolated(`${cn.code} has ${sarString(remaining)} left to refund; ${sarString(amount)} was requested.`, 'amountHalalas')
  }
  const refundedOnDebit = await repo.refundedOnDebitNote(tx, dn.id)
  const failure = checkRefund({ refundHalalas: amount, collectedHalalas: dn.paidHalalas - refundedOnDebit })
  if (failure) throw ruleViolated(failure.message, 'amountHalalas')
  requireApproval(principal, refundedOnDebit + amount)
  const wallet = input.method === STORE_CREDIT_METHOD ? await lockForGrant(tx, principal, cn.customerId) : null

  const paidOn = input.paidOn ?? new Date().toISOString().slice(0, 10)
  const refund = await repo.insertCreditNoteRefund(tx, {
    id: ulid(),
    orgId: dn.orgId,
    branchId: cn.branchId,
    creditNoteId: cn.id,
    debitNoteId: dn.id,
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
  /* F1-07: an outbound `account_payments` row through the tender's payment
   * method line; its Customer Refunds Payable line is matched against the
   * note's refundable line. */
  const refundPartner = await partnerFor(tx, { orgId: cn.orgId, customerId: cn.customerId })
  const refundPrincipal = { ...principal, branchId: cn.branchId }
  const refundPayment = await recordAccountPayment(tx, refundPrincipal, {
    paymentType: 'outbound',
    partnerType: 'customer',
    partnerRowId: refundPartner?.id ?? null,
    linePartnerId: refundPartner?.id ?? cn.customerId,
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
      narration: `Refund against credit note ${cn.code} (${dn.code})`,
      name: `Refund ${cn.code}`,
    },
    source: 'credit_note_refund',
    sourceId: refund.id,
  })
  if (wallet) await keepRefundAsCredit(tx, principal, wallet, cn, refund, refundPayment.moveId)
  const noteEntryId = await postedEntryIdOf(tx, 'credit_note', cn.id)
  if (noteEntryId) await matchLineAgainstEntries(tx, refundPrincipal, refundPayment.counterpartLineId, [noteEntryId])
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
    after: { refundId: refund.id, refundedHalalas: after.refundedHalalas, method: input.method },
    reason: input.note ?? 'refund',
    ...meta,
  })
  return { refund, detail: await creditNoteDetail(tx, after) }
}
