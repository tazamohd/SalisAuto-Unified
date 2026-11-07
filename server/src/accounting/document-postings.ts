/** The income and tax lines of a customer document's entry (finance F1-06).
 *
 *  Odoo's `account.move` for an invoice reads like the invoice: one income
 *  line per invoice line and one tax line per tax. Before F1-06 a posting
 *  wrote two aggregate lines (all the income, all the tax). This module builds
 *  the per-line shape for the four callers — an invoice's issue, its ZATCA
 *  clearance, a debit note, and a credit note — so they cannot drift apart.
 *
 *  What it keeps from the aggregate posting, to the halala:
 *
 *   - the receivable line is the caller's and is unchanged (F1-05);
 *   - the header tax is the document's stored `tax_halalas` (spread over the
 *     distinct taxes of its lines; with one tax, the whole of it);
 *   - the income lines carry the lines' amounts *before* the header discount
 *     and add up to the stored subtotal; the discount is its own line on the
 *     `discountAllowed` role, so income − discount equals the net the old
 *     single income line carried.
 *
 *  A credit note is the mirror (Dr income, Cr discount, Dr tax) on the
 *  `out_refund` move, and its tax line goes to the tax's refund account when
 *  one is set. A document with no lines (a legacy row) falls back to the old
 *  aggregate pair.
 *
 *  No account code appears here: an income account is the line's own
 *  `income_account_id` or the role of its kind; a tax account is the tax's own
 *  or, for a tax with none, the `outputVat` role.
 */
import { and, eq, inArray, isNull } from 'drizzle-orm'
import { allocateLineAmounts, allocateProportionally } from '@salis/contract/rules'
import {
  creditNoteLines,
  debitNoteLines,
  invoiceLines,
  journalEntries,
  journalEntryPaymentState,
  parts,
} from '../db/schema'
import type { Principal, Tx } from '../db/tenant'
import { type PostingLine } from './posting'
import { syncPaymentStateFromLines } from './reconcile'
import { defaultSaleTax, loadTaxes, type TaxRow } from './taxes'

/** A document line as a posting reads it. */
export interface PostingDocLine {
  description: string
  kind: string
  qty: number
  unitPriceHalalas: number
  partSku: string | null
  taxId: string | null
  incomeAccountId: string | null
}

export interface DocumentLinesArgs {
  /** `invoice` for an `out_invoice` entry, `refund` for an `out_refund`. */
  side: 'invoice' | 'refund'
  lines: readonly PostingDocLine[]
  subtotalHalalas: number
  discountHalalas: number
  taxHalalas: number
  /** How many lines the caller puts before these, so a tax line's base index
   *  is its position in the whole entry. */
  offset: number
  /** The label of the aggregate fallback line (a document with no lines). */
  fallbackName: string
}

const NAME_MAX = 200

/** The posting lines for a document's income, discount and tax. */
export async function documentIncomeLines(
  tx: Tx,
  principal: Pick<Principal, 'orgId' | 'userId'>,
  args: DocumentLinesArgs,
): Promise<PostingLine[]> {
  const { side, lines, subtotalHalalas, discountHalalas, taxHalalas, offset } = args
  const amountKey = side === 'invoice' ? 'creditHalalas' : 'debitHalalas'
  const discountKey = side === 'invoice' ? 'debitHalalas' : 'creditHalalas'

  /* A legacy document with no lines: the old aggregate pair. */
  if (lines.length === 0) {
    return [
      { role: 'incomeLabour', [amountKey]: subtotalHalalas - discountHalalas, name: args.fallbackName },
      { role: 'outputVat', [amountKey]: taxHalalas, name: 'VAT' },
    ] as PostingLine[]
  }

  const named = lines.flatMap((l) => (l.taxId ? [l.taxId] : []))
  const known = await loadTaxes(tx, principal.orgId, named)
  const needsDefault = lines.some((l) => !l.taxId)
  const fallback: TaxRow | null = needsDefault ? await defaultSaleTax(tx, principal) : null
  const taxOf = (line: PostingDocLine): TaxRow => {
    const tax = line.taxId ? known.get(line.taxId) : fallback
    if (!tax) throw new Error(`document posting: tax ${line.taxId} is not a live tax of this organization`)
    return tax
  }

  const skus = [...new Set(lines.flatMap((l) => (l.kind === 'part' && l.partSku ? [l.partSku] : [])))]
  const partRows = skus.length
    ? await tx
        .select({ id: parts.id, sku: parts.sku })
        .from(parts)
        .where(and(eq(parts.orgId, principal.orgId), inArray(parts.sku, skus), isNull(parts.deletedAt)))
    : []
  const partIdBySku = new Map(partRows.map((p) => [p.sku, p.id]))

  const amounts = allocateLineAmounts(
    lines.map((l) => ({ qty: l.qty, unitPriceHalalas: l.unitPriceHalalas })),
    subtotalHalalas,
  )

  const out: PostingLine[] = []
  const firstIncomeIndexOfTax = new Map<string, number>()
  const baseOfTax = new Map<string, number>()
  lines.forEach((line, i) => {
    const tax = taxOf(line)
    const amount = amounts[i] as number
    if (!firstIncomeIndexOfTax.has(tax.id)) firstIncomeIndexOfTax.set(tax.id, offset + out.length)
    baseOfTax.set(tax.id, (baseOfTax.get(tax.id) ?? 0) + amount)
    const target = line.incomeAccountId
      ? { accountId: line.incomeAccountId }
      : { role: line.kind === 'part' ? ('incomeParts' as const) : ('incomeLabour' as const) }
    out.push({
      ...target,
      [amountKey]: amount,
      name: line.description.slice(0, NAME_MAX),
      taxId: tax.id,
      quantity: line.qty,
      partId: line.kind === 'part' && line.partSku ? (partIdBySku.get(line.partSku) ?? null) : null,
    } as PostingLine)
  })

  if (discountHalalas > 0) {
    out.push({ role: 'discountAllowed', [discountKey]: discountHalalas, name: 'Discount' } as PostingLine)
  }

  const taxIds = [...baseOfTax.keys()]
  const shares = allocateProportionally(taxHalalas, taxIds.map((id) => baseOfTax.get(id) as number))
  taxIds.forEach((id, i) => {
    const tax = (known.get(id) ?? fallback) as TaxRow
    const accountId = side === 'refund' ? (tax.refundAccountId ?? tax.accountId) : tax.accountId
    out.push({
      ...(accountId ? { accountId } : { role: 'outputVat' as const }),
      [amountKey]: shares[i] as number,
      name: tax.name.slice(0, NAME_MAX),
      taxId: tax.id,
      taxBaseLineIndex: firstIncomeIndexOfTax.get(id) as number,
    } as PostingLine)
  })
  return out
}

/** An invoice's lines, as a posting reads them. */
export async function invoiceLinesForPosting(tx: Tx, orgId: string, invoiceId: string): Promise<PostingDocLine[]> {
  const rows = await tx
    .select()
    .from(invoiceLines)
    .where(and(eq(invoiceLines.orgId, orgId), eq(invoiceLines.invoiceId, invoiceId), isNull(invoiceLines.deletedAt)))
    .orderBy(invoiceLines.sort, invoiceLines.id)
  return rows.map((r) => ({
    description: r.description,
    kind: r.kind,
    qty: Number(r.qty),
    unitPriceHalalas: r.unitPriceHalalas,
    partSku: r.partSku,
    taxId: r.taxId,
    incomeAccountId: r.incomeAccountId,
  }))
}

/** A debit note's lines, as a posting reads them. */
export async function debitNoteLinesForPosting(tx: Tx, orgId: string, debitNoteId: string): Promise<PostingDocLine[]> {
  const rows = await tx
    .select()
    .from(debitNoteLines)
    .where(
      and(eq(debitNoteLines.orgId, orgId), eq(debitNoteLines.debitNoteId, debitNoteId), isNull(debitNoteLines.deletedAt)),
    )
    .orderBy(debitNoteLines.sort, debitNoteLines.id)
  return rows.map((r) => ({
    description: r.description,
    kind: r.kind,
    qty: Number(r.qty),
    unitPriceHalalas: r.unitPriceHalalas,
    partSku: r.partSku,
    taxId: r.taxId,
    incomeAccountId: r.incomeAccountId,
  }))
}

/** A credit note's lines, as a posting reads them: the note's own tax and
 *  income account, else those of the invoice or debit-note line it credits
 *  (and that line's part, which a credit-note line does not store). */
export async function creditNoteLinesForPosting(tx: Tx, orgId: string, creditNoteId: string): Promise<PostingDocLine[]> {
  const rows = await tx
    .select({
      description: creditNoteLines.description,
      kind: creditNoteLines.kind,
      qty: creditNoteLines.qty,
      unitPriceHalalas: creditNoteLines.unitPriceHalalas,
      taxId: creditNoteLines.taxId,
      incomeAccountId: creditNoteLines.incomeAccountId,
      invoiceLineId: creditNoteLines.invoiceLineId,
      debitNoteLineId: creditNoteLines.debitNoteLineId,
    })
    .from(creditNoteLines)
    .where(
      and(eq(creditNoteLines.orgId, orgId), eq(creditNoteLines.creditNoteId, creditNoteId), isNull(creditNoteLines.deletedAt)),
    )
    .orderBy(creditNoteLines.sort, creditNoteLines.id)
  const invoiceLineIds = rows.flatMap((r) => (r.invoiceLineId ? [r.invoiceLineId] : []))
  const debitLineIds = rows.flatMap((r) => (r.debitNoteLineId ? [r.debitNoteLineId] : []))
  const source = new Map<string, { partSku: string | null; taxId: string | null; incomeAccountId: string | null }>()
  if (invoiceLineIds.length) {
    for (const s of await tx
      .select({
        id: invoiceLines.id,
        partSku: invoiceLines.partSku,
        taxId: invoiceLines.taxId,
        incomeAccountId: invoiceLines.incomeAccountId,
      })
      .from(invoiceLines)
      .where(and(eq(invoiceLines.orgId, orgId), inArray(invoiceLines.id, invoiceLineIds)))) {
      source.set(s.id, s)
    }
  }
  if (debitLineIds.length) {
    for (const s of await tx
      .select({
        id: debitNoteLines.id,
        partSku: debitNoteLines.partSku,
        taxId: debitNoteLines.taxId,
        incomeAccountId: debitNoteLines.incomeAccountId,
      })
      .from(debitNoteLines)
      .where(and(eq(debitNoteLines.orgId, orgId), inArray(debitNoteLines.id, debitLineIds)))) {
      source.set(s.id, s)
    }
  }
  return rows.map((r) => {
    const from = source.get((r.invoiceLineId ?? r.debitNoteLineId) as string)
    return {
      description: r.description,
      kind: r.kind,
      qty: Number(r.qty),
      unitPriceHalalas: r.unitPriceHalalas,
      partSku: from?.partSku ?? null,
      taxId: r.taxId ?? from?.taxId ?? null,
      incomeAccountId: r.incomeAccountId ?? from?.incomeAccountId ?? null,
    }
  })
}

/** Moves a posted document's payment-state twin after a payment or a
 *  credit note. Finance F1-07: the twin is recomputed from the move's matched
 *  lines (`syncPaymentStateFromLines`), bounded by what the document's own
 *  columns say it still owes (`total − paid − credit applied`), so a payment
 *  recorded before matching existed still counts.
 *
 *  Only the mutable twin changes — the frozen entry and its lines are never
 *  touched (0106). A document with no posted entry (legacy) or no twin has
 *  nothing to move. */
export async function syncPaymentState(
  tx: Tx,
  source: 'invoice' | 'debit_note' | 'credit_note' | 'supplier_bill',
  sourceId: string,
  /** For a credit note, `paidHalalas` is what was refunded in money and
   *  `creditAppliedHalalas` what was applied to the receivable. */
  amounts: { totalHalalas: number; paidHalalas: number; creditAppliedHalalas: number },
): Promise<void> {
  const [entry] = await tx
    .select({ id: journalEntries.id, orgId: journalEntries.orgId })
    .from(journalEntries)
    .where(and(eq(journalEntries.source, source), eq(journalEntries.sourceId, sourceId), isNull(journalEntries.deletedAt)))
    .limit(1)
  if (!entry) return
  await syncPaymentStateFromLines(tx, entry.orgId, entry.id, {
    totalHalalas: amounts.totalHalalas,
    capResidualHalalas: amounts.totalHalalas - amounts.paidHalalas - amounts.creditAppliedHalalas,
  })
}

/** The move a document produced and where its payment stands, for a
 *  presenter. All null for a document with no posted entry (legacy, draft). */
export interface MoveFacts {
  moveId: string | null
  paymentState: string | null
  residualHalalas: number | null
}

export const NO_MOVE: MoveFacts = { moveId: null, paymentState: null, residualHalalas: null }

/** The posted entry (and its payment-state twin) of each document of one kind,
 *  in one query. A document with no entry is absent from the map. */
export async function moveFactsOf(
  tx: Tx,
  source: 'invoice' | 'debit_note' | 'credit_note',
  ids: readonly string[],
): Promise<Map<string, MoveFacts>> {
  const unique = [...new Set(ids)]
  if (unique.length === 0) return new Map()
  const rows = await tx
    .select({
      sourceId: journalEntries.sourceId,
      moveId: journalEntries.id,
      paymentState: journalEntryPaymentState.paymentState,
      residual: journalEntryPaymentState.amountResidualHalalas,
    })
    .from(journalEntries)
    .leftJoin(journalEntryPaymentState, eq(journalEntryPaymentState.journalEntryId, journalEntries.id))
    .where(
      and(eq(journalEntries.source, source), inArray(journalEntries.sourceId, unique), isNull(journalEntries.deletedAt)),
    )
  const out = new Map<string, MoveFacts>()
  for (const row of rows) {
    if (!row.sourceId) continue
    out.set(row.sourceId, {
      moveId: row.moveId,
      paymentState: row.paymentState ?? null,
      residualHalalas: row.residual === null || row.residual === undefined ? null : Number(row.residual),
    })
  }
  return out
}

/** One document's facts (`NO_MOVE` when it has no entry). */
export async function moveFactOf(
  tx: Tx,
  source: 'invoice' | 'debit_note' | 'credit_note',
  id: string,
): Promise<MoveFacts> {
  return (await moveFactsOf(tx, source, [id])).get(id) ?? NO_MOVE
}
