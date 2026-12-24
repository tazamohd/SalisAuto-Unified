/** Payments and payment method lines (finance F1-07), spread onto the end of
 *  `COLLECTIONS` (`registry/collections.ts`).
 *
 *  `paymentMethodLines` (Odoo `account.payment.method.line`) is writable
 *  through the generic router on `accounting` (`payment-writers.ts`).
 *
 *  `accountPayments` (Odoo `account.payment`) is read-only here: a payment is
 *  made by the Register Payment wizard or a counter route and cancelled by
 *  `POST /accounting/payments/:id/cancel` (`routes/accounting-payments.ts`),
 *  never edited. Its presenter adds the partner's name, the journal, the
 *  method line, and what of its receivable / payable line is matched and what
 *  is still open (on account).
 */
import { and, eq, inArray, isNull, or } from 'drizzle-orm'
import { STORE_CREDIT_METHOD } from '@salis/contract'
import { GENERAL_JOURNAL } from '../../accounting/payment-methods'
import * as s from '../../db/schema'
import type { Tx } from '../../db/tenant'
import { count, meta } from '../../present'
import { define, type CollectionDef } from '../types'

type DbRow = Record<string, unknown>

interface PaymentFacts {
  partnerName: string | null
  partnerNameAr: string | null
  journalCode: string | null
  journalName: string | null
  journalNameAr: string | null
  methodLineName: string | null
  methodLineNameAr: string | null
  methodCode: string | null
  moveCode: string | null
  matchedHalalas: number
  residualHalalas: number
}

const factsOf = (row: object): PaymentFacts | null => (row as { facts?: PaymentFacts }).facts ?? null

async function augmentPayments(tx: Tx, rows: DbRow[]): Promise<DbRow[]> {
  if (rows.length === 0) return rows
  const ids = <K extends string>(key: K) =>
    [...new Set(rows.map((r) => r[key]).filter((v): v is string => typeof v === 'string'))]
  const partnerIds = ids('partnerId')
  const journalIds = ids('journalId')
  const lineIds = ids('paymentMethodLineId')
  const moveIds = ids('moveId')
  const partners = partnerIds.length
    ? await tx
        .select({ id: s.partners.id, name: s.partners.name, nameAr: s.partners.nameAr })
        .from(s.partners)
        .where(inArray(s.partners.id, partnerIds))
    : []
  const journals = journalIds.length
    ? await tx
        .select({ id: s.accountJournals.id, code: s.accountJournals.code, name: s.accountJournals.name, nameAr: s.accountJournals.nameAr })
        .from(s.accountJournals)
        .where(inArray(s.accountJournals.id, journalIds))
    : []
  const methodLines = lineIds.length
    ? await tx
        .select({
          id: s.paymentMethodLines.id,
          name: s.paymentMethodLines.name,
          nameAr: s.paymentMethodLines.nameAr,
          methodCode: s.paymentMethodLines.methodCode,
        })
        .from(s.paymentMethodLines)
        .where(inArray(s.paymentMethodLines.id, lineIds))
    : []
  const moves = moveIds.length
    ? await tx.select({ id: s.journalEntries.id, code: s.journalEntries.code }).from(s.journalEntries).where(inArray(s.journalEntries.id, moveIds))
    : []
  /* The counterpart line of each move: the receivable / payable side, which
   * is the second line of an inbound payment and the first of an outbound. */
  const lines = moveIds.length
    ? await tx
        .select({
          id: s.journalLines.id,
          entryId: s.journalLines.journalEntryId,
          sort: s.journalLines.sort,
          debit: s.journalLines.debitHalalas,
          credit: s.journalLines.creditHalalas,
          residual: s.journalLineReconcileState.amountResidualHalalas,
        })
        .from(s.journalLines)
        .leftJoin(s.journalLineReconcileState, eq(s.journalLineReconcileState.journalLineId, s.journalLines.id))
        .where(inArray(s.journalLines.journalEntryId, moveIds))
    : []
  const counterpartLineIds = lines.map((l) => l.id)
  const partials = counterpartLineIds.length
    ? await tx
        .select({
          debit: s.journalLinePartialReconciles.debitLineId,
          credit: s.journalLinePartialReconciles.creditLineId,
          amount: s.journalLinePartialReconciles.amountHalalas,
        })
        .from(s.journalLinePartialReconciles)
        .where(
          and(
            isNull(s.journalLinePartialReconciles.deletedAt),
            or(
              inArray(s.journalLinePartialReconciles.debitLineId, counterpartLineIds),
              inArray(s.journalLinePartialReconciles.creditLineId, counterpartLineIds),
            ),
          ),
        )
    : []
  const partnerById = new Map(partners.map((p) => [p.id, p]))
  const journalById = new Map(journals.map((j) => [j.id, j]))
  const methodLineById = new Map(methodLines.map((m) => [m.id, m]))
  const moveById = new Map(moves.map((m) => [m.id, m]))
  return rows.map((row) => {
    const sort = row.paymentType === 'inbound' ? 1 : 0
    const line = lines.find((l) => l.entryId === row.moveId && l.sort === sort)
    const matched = line
      ? partials.filter((p) => p.debit === line.id || p.credit === line.id).reduce((sum, p) => sum + Number(p.amount), 0)
      : 0
    const partner = partnerById.get(String(row.partnerId))
    const journal = journalById.get(String(row.journalId))
    const methodLine = methodLineById.get(String(row.paymentMethodLineId))
    const facts: PaymentFacts = {
      partnerName: partner?.name ?? null,
      partnerNameAr: partner?.nameAr ?? null,
      journalCode: journal?.code ?? null,
      journalName: journal?.name ?? null,
      journalNameAr: journal?.nameAr ?? null,
      methodLineName: methodLine?.name ?? null,
      methodLineNameAr: methodLine?.nameAr ?? null,
      methodCode: methodLine?.methodCode ?? null,
      moveCode: moveById.get(String(row.moveId))?.code ?? null,
      matchedHalalas: matched,
      residualHalalas: line && line.residual !== null ? Math.abs(Number(line.residual)) : 0,
    }
    return { ...row, facts }
  })
}

export const PAYMENT_COLLECTIONS: readonly CollectionDef[] = [
  define({
    key: 'paymentMethodLines',
    path: 'accounting/payment-method-lines',
    table: s.paymentMethodLines,
    module: 'accounting',
    entity: 'payment_method_line',
    search: ['name', 'nameAr', 'methodCode'],
    sortable: ['sequence', 'name', 'createdAt'],
    filterable: ['journalId', 'methodCode', 'paymentType', 'active', 'branchId'],
    defaultSort: { column: 'sequence', dir: 'asc' },
    writable: true,
    deletable: true,
    present: (row) => ({
      ...meta(row),
      journalId: row.journalId,
      methodCode: row.methodCode,
      paymentType: row.paymentType,
      name: row.name,
      nameAr: row.nameAr ?? null,
      paymentAccountId: row.paymentAccountId ?? null,
      lineBranchId: row.branchId ?? null,
      sequence: row.sequence,
      active: row.active,
      odooExternalId: row.odooExternalId ?? null,
    }),
  }),

  define({
    key: 'accountPayments',
    path: 'accounting/payments',
    table: s.accountPayments,
    module: 'accounting',
    entity: 'account_payment',
    search: ['memo', 'reference'],
    sortable: ['paymentDate', 'amountHalalas', 'createdAt'],
    filterable: ['state', 'paymentType', 'partnerType', 'partnerId', 'journalId', 'source'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    augment: augmentPayments,
    present: (row) => {
      const facts = factsOf(row)
      return {
        ...meta(row),
        paymentType: row.paymentType,
        partnerType: row.partnerType,
        partnerId: row.partnerId ?? null,
        partnerName: facts?.partnerName ?? null,
        partnerNameAr: facts?.partnerNameAr ?? null,
        journalId: row.journalId,
        journalCode: facts?.journalCode ?? null,
        journalName: facts?.journalName ?? null,
        journalNameAr: facts?.journalNameAr ?? null,
        paymentMethodLineId: row.paymentMethodLineId ?? null,
        methodLineName: facts?.methodLineName ?? null,
        methodLineNameAr: facts?.methodLineNameAr ?? null,
        /* Store credit has no method line: it is the one payment posted in the
         * general journal without one. */
        methodCode:
          facts?.methodCode ??
          (!row.paymentMethodLineId && facts?.journalCode === GENERAL_JOURNAL ? STORE_CREDIT_METHOD : null),
        amountHalalas: count(row.amountHalalas),
        matchedHalalas: facts?.matchedHalalas ?? 0,
        residualHalalas: facts?.residualHalalas ?? 0,
        paymentDate: row.paymentDate,
        memo: row.memo ?? null,
        reference: row.reference ?? null,
        state: row.state,
        moveId: row.moveId ?? null,
        moveCode: facts?.moveCode ?? null,
        reversalMoveId: row.reversalMoveId ?? null,
        source: row.source ?? null,
        sourceId: row.sourceId ?? null,
      }
    },
  }),
]

/** A payment matched against a document's move, for the document's presenter. */
export interface MatchedPayment {
  paymentId: string
  amountHalalas: number
  paymentDate: string
  state: string
  paymentType: string
  journalCode: string | null
}

/** The payments matched against each of the given moves (by move id), with
 *  the amount each matched. Credit notes matched against a move are not
 *  payments and are left out. */
export async function matchedPaymentsOf(tx: Tx, moveIds: readonly string[]): Promise<Map<string, MatchedPayment[]>> {
  const out = new Map<string, MatchedPayment[]>()
  const unique = [...new Set(moveIds)]
  if (unique.length === 0) return out
  const lines = await tx
    .select({ id: s.journalLines.id, entryId: s.journalLines.journalEntryId })
    .from(s.journalLines)
    .innerJoin(s.journalLineReconcileState, eq(s.journalLineReconcileState.journalLineId, s.journalLines.id))
    .where(inArray(s.journalLines.journalEntryId, unique))
  if (lines.length === 0) return out
  const entryOfLine = new Map(lines.map((l) => [l.id, l.entryId]))
  const lineIds = lines.map((l) => l.id)
  const partials = await tx
    .select({
      debit: s.journalLinePartialReconciles.debitLineId,
      credit: s.journalLinePartialReconciles.creditLineId,
      amount: s.journalLinePartialReconciles.amountHalalas,
    })
    .from(s.journalLinePartialReconciles)
    .where(
      and(
        isNull(s.journalLinePartialReconciles.deletedAt),
        or(
          inArray(s.journalLinePartialReconciles.debitLineId, lineIds),
          inArray(s.journalLinePartialReconciles.creditLineId, lineIds),
        ),
      ),
    )
  if (partials.length === 0) return out
  const counterpartIds = [...new Set(partials.map((p) => (entryOfLine.has(p.debit) ? p.credit : p.debit)))]
  const counterpartLines = await tx
    .select({ id: s.journalLines.id, entryId: s.journalLines.journalEntryId })
    .from(s.journalLines)
    .where(inArray(s.journalLines.id, counterpartIds))
  const entryOfCounterpart = new Map(counterpartLines.map((l) => [l.id, l.entryId]))
  const paymentRows = await tx
    .select({
      id: s.accountPayments.id,
      moveId: s.accountPayments.moveId,
      paymentDate: s.accountPayments.paymentDate,
      state: s.accountPayments.state,
      paymentType: s.accountPayments.paymentType,
      journalCode: s.accountJournals.code,
    })
    .from(s.accountPayments)
    .leftJoin(s.accountJournals, eq(s.accountJournals.id, s.accountPayments.journalId))
    .where(inArray(s.accountPayments.moveId, [...new Set(counterpartLines.map((l) => l.entryId))]))
  const paymentByMove = new Map(paymentRows.map((p) => [String(p.moveId), p]))
  for (const p of partials) {
    const ownLine = entryOfLine.has(p.debit) ? p.debit : p.credit
    const other = ownLine === p.debit ? p.credit : p.debit
    const moveId = entryOfLine.get(ownLine) as string
    const payment = paymentByMove.get(String(entryOfCounterpart.get(other)))
    if (!payment) continue
    const list = out.get(moveId) ?? []
    const existing = list.find((m) => m.paymentId === payment.id)
    if (existing) existing.amountHalalas += Number(p.amount)
    else {
      list.push({
        paymentId: payment.id,
        amountHalalas: Number(p.amount),
        paymentDate: String(payment.paymentDate),
        state: payment.state,
        paymentType: payment.paymentType,
        journalCode: payment.journalCode ?? null,
      })
    }
    out.set(moveId, list)
  }
  for (const list of out.values()) list.sort((a, b) => (a.paymentDate < b.paymentDate ? -1 : a.paymentDate > b.paymentDate ? 1 : 0))
  return out
}
