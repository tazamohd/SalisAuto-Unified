/** Payments (finance F1-07): Odoo's `account.payment`.
 *
 *  Every movement of money writes one `account_payments` row and posts one
 *  entry in Odoo's shape:
 *
 *    inbound   Dr the method line's account (or outstanding receipts)
 *              Cr the partner's receivable (or what the caller names)
 *    outbound  Dr the partner's payable (or customer refunds payable)
 *              Cr the method line's account (or outstanding payments)
 *
 *  The counter routes (invoice payments and receipts, debit-note payments,
 *  credit-note refunds, bill payments) call `recordAccountPayment` and keep
 *  their own row and source (`source` / `source_id` on the payment name it);
 *  the Register Payment wizard (`routes/accounting-payments.ts`) calls it with
 *  `register_payment`. The caller then matches the counterpart line against
 *  the documents it pays (`accounting/reconcile.ts`).
 *
 *  A payment is `paid` when its money is on the journal's own account (cash)
 *  and `in_process` while it waits on an outstanding account. Its money never
 *  changes; `cancelAccountPayment` reverses it.
 */
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { AccountPaymentSource, AccountRole, PaymentType } from '@salis/contract'
import {
  accountPayments,
  creditNotes,
  debitNotes,
  invoices,
  journalEntries,
  journalLineReconcileState,
  journalLines,
  supplierBills,
} from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { ApiError } from '../http/errors'
import { assertTransition } from '../writers/writers'
import { ulid } from 'ulid'
import { paymentMethodLineFor } from './payment-methods'
import { postJournalEntry, type PostingLine } from './posting'
import { syncPaymentState } from './document-postings'
import { matchLineAgainstEntries, partialsOfEntries, unreconcilePartial } from './reconcile'

type Counterpart = { accountId: string } | { role: AccountRole }

export interface RecordPaymentArgs {
  paymentType: PaymentType
  partnerType: 'customer' | 'supplier'
  /** The `partners` row, when the counterparty has one (null for a walk-in). */
  partnerRowId: string | null
  /** The partner id written on the entry and its counterpart line (a legacy
   *  customer or supplier id when there is no partner row, as F1-05 does). */
  linePartnerId: string | null
  method: string
  journalId?: string | null
  paymentMethodLineId?: string | null
  amountHalalas: number
  paymentDate: string
  memo?: string | null
  reference?: string | null
  counterpart: Counterpart
  posting: { source: string; sourceId: string; ref: string | null; narration: string; name: string }
  source: AccountPaymentSource
  sourceId: string | null
  /** The payment's id, when the caller needs it before the row exists. */
  id?: string
}

export interface RecordedPayment {
  id: string
  moveId: string
  /** The payment's receivable / payable line, to match against documents. */
  counterpartLineId: string
  state: 'in_process' | 'paid'
  journalId: string
  paymentMethodLineId: string | null
}

/** The line at `sort` of an entry. */
export async function lineAt(tx: Tx, orgId: string, entryId: string, sort: number): Promise<string> {
  const [row] = await tx
    .select({ id: journalLines.id })
    .from(journalLines)
    .where(and(eq(journalLines.orgId, orgId), eq(journalLines.journalEntryId, entryId), eq(journalLines.sort, sort)))
    .limit(1)
  if (!row) throw new Error(`account payment: entry ${entryId} has no line ${sort}`)
  return row.id
}

/** Writes the payment row and posts its entry. */
export async function recordAccountPayment(tx: Tx, principal: Principal, args: RecordPaymentArgs): Promise<RecordedPayment> {
  if (!Number.isSafeInteger(args.amountHalalas) || args.amountHalalas <= 0) {
    throw new ApiError('rule_violated', 'A payment must be greater than zero.', {
      messages: { en: 'A payment must be greater than zero.', ar: 'يجب أن يكون مبلغ الدفعة أكبر من صفر.' },
    })
  }
  const method = await paymentMethodLineFor(tx, principal, {
    method: args.method,
    paymentType: args.paymentType,
    partnerType: args.partnerType,
    journalId: args.journalId ?? null,
    paymentMethodLineId: args.paymentMethodLineId ?? null,
  })
  const id = args.id ?? ulid()
  const state = method.immediate ? 'paid' : 'in_process'
  await tx.insert(accountPayments).values({
    id,
    orgId: principal.orgId,
    branchId: principal.branchId,
    paymentType: args.paymentType,
    partnerType: args.partnerType,
    partnerId: args.partnerRowId,
    journalId: method.journal.id,
    paymentMethodLineId: method.methodLineId,
    amountHalalas: args.amountHalalas,
    paymentDate: args.paymentDate,
    memo: args.memo ?? null,
    reference: args.reference ?? null,
    state,
    source: args.source,
    sourceId: args.sourceId,
    createdBy: principal.userId,
    updatedBy: principal.userId,
  })

  const amount = args.amountHalalas
  const counterpart: PostingLine = {
    ...args.counterpart,
    ...(args.paymentType === 'inbound' ? { creditHalalas: amount } : { debitHalalas: amount }),
    partnerId: args.linePartnerId,
    name: args.posting.name,
    dateMaturity: args.paymentDate,
  } as PostingLine
  const liquidity: PostingLine = {
    ...method.target,
    ...(args.paymentType === 'inbound' ? { debitHalalas: amount } : { creditHalalas: amount }),
    partnerId: args.linePartnerId,
    name: args.posting.name,
  } as PostingLine
  const lines = args.paymentType === 'inbound' ? [liquidity, counterpart] : [counterpart, liquidity]
  const moveId = await postJournalEntry(tx, principal, {
    journal: method.journal.code,
    journalId: method.journal.id,
    entryDate: args.paymentDate,
    ref: args.posting.ref,
    narration: args.posting.narration,
    source: args.posting.source,
    sourceId: args.posting.sourceId,
    partnerId: args.linePartnerId,
    lines,
  })
  await tx
    .update(accountPayments)
    .set({ moveId, updatedBy: principal.userId })
    .where(and(eq(accountPayments.orgId, principal.orgId), eq(accountPayments.id, id)))
  const counterpartLineId = await lineAt(tx, principal.orgId, moveId, args.paymentType === 'inbound' ? 1 : 0)
  return { id, moveId, counterpartLineId, state, journalId: method.journal.id, paymentMethodLineId: method.methodLineId }
}

/** The live payment a counter row produced (its `source` / `source_id`). */
export async function accountPaymentOf(tx: Tx, orgId: string, source: AccountPaymentSource, sourceId: string) {
  const [row] = await tx
    .select()
    .from(accountPayments)
    .where(
      and(
        eq(accountPayments.orgId, orgId),
        eq(accountPayments.source, source),
        eq(accountPayments.sourceId, sourceId),
        isNull(accountPayments.deletedAt),
      ),
    )
    .limit(1)
  return row ?? null
}

/** The open residual of each move, by move id: the sum of its reconcilable
 *  lines' residuals (`journal_line_reconcile_state`, which matching moves at
 *  once; the move's own twin follows only on a sync). A move with no
 *  reconcilable line is absent. */
export async function entryResidualsOf(tx: Tx, orgId: string, entryIds: readonly string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>()
  if (entryIds.length === 0) return out
  const rows = await tx
    .select({ id: journalLines.journalEntryId, residual: journalLineReconcileState.amountResidualHalalas })
    .from(journalLines)
    .innerJoin(
      journalLineReconcileState,
      and(eq(journalLineReconcileState.orgId, journalLines.orgId), eq(journalLineReconcileState.journalLineId, journalLines.id)),
    )
    .where(and(eq(journalLines.orgId, orgId), inArray(journalLines.journalEntryId, [...entryIds])))
  for (const r of rows) out.set(r.id, (out.get(r.id) ?? 0) + Math.abs(Number(r.residual)))
  return out
}

/** Mirrors what matching settled on a document into the document's own
 *  columns, then recomputes its payment state. A payment registered in
 *  Accounting settles its documents through matching; the counter routes,
 *  the aging reports and the credit-note application read the document's own
 *  `paid` figure and status, so the two must say the same thing. A positive
 *  `settledHalalas` is money matched against the document (the wizard); a
 *  negative one is money unmatched (a cancel), which reopens the document:
 *  the lifecycle has no arrow out of `paid` because a payment is final, but
 *  the payment that closed it no longer exists, so the status goes back to
 *  what the figures say. Zero only recomputes the state. A move that is not a
 *  document's (a payment, a plain entry) is left alone. */
export async function mirrorSettlementOfEntry(tx: Tx, principal: Principal, entryId: string, settledHalalas: number): Promise<void> {
  const [entry] = await tx
    .select({ source: journalEntries.source, sourceId: journalEntries.sourceId })
    .from(journalEntries)
    .where(eq(journalEntries.id, entryId))
    .limit(1)
  if (!entry?.sourceId || !entry.source) return
  const mirror = Object.hasOwn(SETTLEMENT_MIRRORS, entry.source) ? SETTLEMENT_MIRRORS[entry.source] : undefined
  if (mirror) await mirror(tx, principal, entry.sourceId, settledHalalas)
}

/** A document's own money columns, as the mirror reads them. */
interface DocumentFigures {
  total: number
  paid: number
  creditApplied: number
  status: string
}

/** A document whose own `paid` figure and status follow its matches. */
interface SettledDocument {
  source: 'invoice' | 'supplier_bill'
  lifecycle: 'invoice' | 'supplierBill'
  load(tx: Tx, id: string): Promise<DocumentFigures | null>
  write(tx: Tx, principal: Principal, id: string, paid: number, status: string): Promise<void>
  /** The status after a match (`forward`) or an unmatch, from the figures. */
  statusOf(figures: DocumentFigures, paid: number, forward: boolean): string
}

const SETTLED_INVOICE: SettledDocument = {
  source: 'invoice',
  lifecycle: 'invoice',
  async load(tx, id) {
    const [doc] = await tx.select().from(invoices).where(eq(invoices.id, id)).for('update').limit(1)
    return doc ? { total: doc.totalHalalas, paid: doc.paidHalalas, creditApplied: doc.creditAppliedHalalas, status: doc.status } : null
  },
  async write(tx, principal, id, paid, status) {
    await tx.update(invoices).set({ paidHalalas: paid, status, updatedBy: principal.userId }).where(eq(invoices.id, id))
  },
  statusOf(doc, paid, forward) {
    const settled = paid + doc.creditApplied >= doc.total
    if (forward) return settled ? 'paid' : 'partial'
    return settled ? 'paid' : paid > 0 || doc.creditApplied > 0 ? 'partial' : 'unpaid'
  },
}

const SETTLED_BILL: SettledDocument = {
  source: 'supplier_bill',
  lifecycle: 'supplierBill',
  async load(tx, id) {
    const [doc] = await tx.select().from(supplierBills).where(eq(supplierBills.id, id)).for('update').limit(1)
    return doc ? { total: doc.grossHalalas, paid: doc.paidHalalas, creditApplied: 0, status: doc.status } : null
  },
  async write(tx, principal, id, paid, status) {
    await tx.update(supplierBills).set({ paidHalalas: paid, status, updatedBy: principal.userId }).where(eq(supplierBills.id, id))
  },
  statusOf(doc, paid, forward) {
    if (forward) return paid >= doc.total ? 'paid' : 'partially_paid'
    return paid >= doc.total ? 'paid' : paid > 0 ? 'partially_paid' : 'posted'
  },
}

function mirrorSettled(kind: SettledDocument) {
  return async (tx: Tx, principal: Principal, id: string, settledHalalas: number): Promise<void> => {
    const doc = await kind.load(tx, id)
    if (!doc) return
    let paid = doc.paid
    let status = doc.status
    if (settledHalalas !== 0) {
      paid = Math.min(doc.total, Math.max(0, doc.paid + settledHalalas))
      const forward = settledHalalas > 0
      status = kind.statusOf(doc, paid, forward)
      if (forward) assertTransition(kind.lifecycle, doc.status, status)
      if (paid !== doc.paid || status !== doc.status) await kind.write(tx, principal, id, paid, status)
    }
    await syncPaymentState(tx, kind.source, id, { totalHalalas: doc.total, paidHalalas: paid, creditAppliedHalalas: doc.creditApplied })
  }
}

/** A note whose payment state is recomputed but whose own columns the wizard
 *  never writes (its counter routes own them). */
function resyncOnly(
  source: 'debit_note' | 'credit_note',
  load: (tx: Tx, id: string) => Promise<{ totalHalalas: number; paidHalalas: number; creditAppliedHalalas: number } | null>,
) {
  return async (tx: Tx, _principal: Principal, id: string): Promise<void> => {
    const amounts = await load(tx, id)
    if (amounts) await syncPaymentState(tx, source, id, amounts)
  }
}

/** One row per document kind a settlement can land on. A move of any other
 *  source (a payment, a plain entry) is left alone. */
const SETTLEMENT_MIRRORS: Record<string, (tx: Tx, principal: Principal, id: string, settledHalalas: number) => Promise<void>> = {
  invoice: mirrorSettled(SETTLED_INVOICE),
  supplier_bill: mirrorSettled(SETTLED_BILL),
  debit_note: resyncOnly('debit_note', async (tx, id) => {
    const [doc] = await tx.select().from(debitNotes).where(eq(debitNotes.id, id)).limit(1)
    return doc ? { totalHalalas: doc.totalHalalas, paidHalalas: doc.paidHalalas, creditAppliedHalalas: doc.creditAppliedHalalas } : null
  }),
  credit_note: resyncOnly('credit_note', async (tx, id) => {
    const [doc] = await tx.select().from(creditNotes).where(eq(creditNotes.id, id)).limit(1)
    return doc
      ? { totalHalalas: doc.totalHalalas, paidHalalas: doc.refundedHalalas, creditAppliedHalalas: doc.appliedToReceivableHalalas }
      : null
  }),
}

function refuse(code: 'rule_violated' | 'conflict', en: string, ar: string): ApiError {
  return new ApiError(code, en, { messages: { en, ar } })
}

/** Cancels a payment registered in Accounting (Odoo's "Cancel" on a payment):
 *  its matches are undone, its entry is reversed by a mirror entry
 *  (`reversed_entry_id` = the payment's move) whose lines are matched against
 *  the original's, and the payment is `canceled`. The posted entry is never
 *  touched. A payment a counter route recorded is cancelled from its
 *  document (a credit note, a refund), not here. Returns the documents'
 *  entries whose payment state moved. */
export async function cancelAccountPayment(
  tx: Tx,
  principal: Principal,
  payment: typeof accountPayments.$inferSelect,
): Promise<{ reversalMoveId: string; touchedEntries: string[] }> {
  if (payment.state === 'canceled') {
    throw refuse('conflict', 'This payment is already cancelled.', 'هذه الدفعة ملغاة بالفعل.')
  }
  if (payment.source !== 'register_payment' || !payment.moveId) {
    throw refuse(
      'conflict',
      'This payment was recorded on its document. Correct it there, with a credit note or a refund.',
      'سُجّلت هذه الدفعة على مستندها. صحّحها هناك بإشعار دائن أو باسترداد.',
    )
  }
  const moveId = payment.moveId
  const partials = await partialsOfEntries(tx, principal.orgId, [moveId])
  const partnerLineIds = [...new Set(partials.flatMap((p) => [p.debitLineId, p.creditLineId]))]
  const connected = partnerLineIds.length
    ? await tx
        .select({ entryId: journalLines.journalEntryId })
        .from(journalLines)
        .where(and(eq(journalLines.orgId, principal.orgId), inArray(journalLines.id, partnerLineIds)))
    : []
  const connectedEntries = [...new Set(connected.map((r) => r.entryId))].filter((id) => id !== moveId)
  const residualsBefore = await entryResidualsOf(tx, principal.orgId, connectedEntries)
  const touched = new Set<string>()
  for (const partial of partials) {
    for (const entryId of await unreconcilePartial(tx, principal, partial.id)) touched.add(entryId)
  }
  touched.delete(moveId)

  const lines = await tx
    .select({
      id: journalLines.id,
      accountId: journalLines.accountId,
      debit: journalLines.debitHalalas,
      credit: journalLines.creditHalalas,
      partnerId: journalLines.partnerId,
      name: journalLines.name,
      dateMaturity: journalLines.dateMaturity,
      reconcilable: journalLineReconcileState.journalLineId,
    })
    .from(journalLines)
    .leftJoin(
      journalLineReconcileState,
      and(eq(journalLineReconcileState.orgId, journalLines.orgId), eq(journalLineReconcileState.journalLineId, journalLines.id)),
    )
    .where(and(eq(journalLines.orgId, principal.orgId), eq(journalLines.journalEntryId, moveId)))
    .orderBy(journalLines.sort)
  const [move] = await tx
    .select({ code: journalEntries.code, ref: journalEntries.ref, partnerId: journalEntries.partnerId })
    .from(journalEntries)
    .where(eq(journalEntries.id, moveId))
    .limit(1)
  /* The workshop's calendar day, not UTC's: a reversal after midnight Riyadh
   * time belongs to the new day. */
  const [{ d: riyadhDay }] = (await tx.execute(
    sql`select to_char((now() at time zone 'Asia/Riyadh')::date, 'YYYY-MM-DD') as d`,
  )) as unknown as Array<{ d: string }>
  const today = riyadhDay
  const reversalMoveId = await postJournalEntry(tx, principal, {
    journal: '',
    journalId: payment.journalId,
    entryDate: today,
    ref: move?.ref ?? null,
    narration: `Reversal of ${move?.code ?? 'payment'}`,
    source: 'account_payment_cancel',
    sourceId: payment.id,
    partnerId: move?.partnerId ?? null,
    reversedEntryId: moveId,
    lines: lines.map((l) => ({
      accountId: l.accountId,
      debitHalalas: Number(l.credit),
      creditHalalas: Number(l.debit),
      partnerId: l.partnerId,
      name: l.name ? `Reversal: ${l.name}`.slice(0, 200) : 'Reversal',
      dateMaturity: l.dateMaturity === null ? null : String(l.dateMaturity),
    })),
  })
  /* The payment's open lines and their mirrors close each other. */
  for (const line of lines) {
    if (line.reconcilable) await matchLineAgainstEntries(tx, principal, line.id, [reversalMoveId])
  }
  await tx
    .update(accountPayments)
    .set({ state: 'canceled', reversalMoveId, updatedBy: principal.userId })
    .where(and(eq(accountPayments.orgId, principal.orgId), eq(accountPayments.id, payment.id)))
  /* What the cancel reopened on each document: its residual grew by the
   * amount the payment had settled. */
  const residualsAfter = await entryResidualsOf(tx, principal.orgId, [...touched])
  for (const entryId of touched) {
    const before = residualsBefore.get(entryId)
    const after = residualsAfter.get(entryId)
    const reopened = before === undefined || after === undefined ? 0 : Math.abs(after) - Math.abs(before)
    await mirrorSettlementOfEntry(tx, principal, entryId, -Math.max(0, reopened))
  }
  return { reversalMoveId, touchedEntries: [...touched] }
}
