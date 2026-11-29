/** Pure rules of the spare parts flow (HANDOFF §7). The server calls these;
 *  tests pin them. Money is integer halalas. */
import type {
  MoneyTriple,
  PartKind,
  PartsLineState,
  PartsRequestStatus,
  PartsStep,
  QuoteSuggestion,
  ThreeWayMatchLine,
} from '../entities/parts-flow'
import { computeInvoiceTotals } from './money'

/* ── pricing (owner decision: the customer sees the sale price only) ── */

/** A supplier part's sale price for one unit: the quote's cost × (1 + markup),
 *  half-up to the halala. `markupBps` is basis points (1500 = 15%). */
export function saleUnitFromCost(unitCostHalalas: number, markupBps: number): number {
  if (!Number.isSafeInteger(unitCostHalalas) || unitCostHalalas < 0) throw new RangeError('unitCostHalalas')
  if (!Number.isSafeInteger(markupBps) || markupBps < 0) throw new RangeError('markupBps')
  const scaled = BigInt(unitCostHalalas) * BigInt(10_000 + markupBps)
  return Number((scaled + 5_000n) / 10_000n)
}

/** Subtotal, VAT 15% and total of what the customer is asked to approve. */
export function partsOfferTotals(lines: readonly { qty: number; saleUnitHalalas: number }[]): MoneyTriple {
  const t = computeInvoiceTotals(lines.map((l) => ({ qty: l.qty, unitPriceHalalas: l.saleUnitHalalas })))
  return { subtotalHalalas: t.subtotalHalalas, vatHalalas: t.taxHalalas, totalHalalas: t.totalHalalas }
}

/* ── the supplier pick suggestion (HANDOFF §4 rule 7: suggestion only) ── */

export interface RankableQuote {
  id: string
  partKind: PartKind
  unitCostHalalas: number
  etaDays: number
}

/** The rule, stated once: a genuine (OEM) part first; among those, the lowest
 *  unit price; then the shortest delivery; then the quote recorded first (the
 *  lower id). With no OEM quote, the same order among the aftermarket ones.
 *  Deterministic for the same quotes. Returns null with no quotes. */
export function suggestSupplierQuote(quotes: readonly RankableQuote[]): QuoteSuggestion | null {
  if (quotes.length === 0) return null
  const ranked = [...quotes].sort(
    (a, b) =>
      Number(a.partKind !== 'oem') - Number(b.partKind !== 'oem') ||
      a.unitCostHalalas - b.unitCostHalalas ||
      a.etaDays - b.etaDays ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  )
  const best = ranked[0]!
  const oem = best.partKind === 'oem'
  const eta = best.etaDays === 0 ? 'same day' : `${best.etaDays} day(s)`
  const etaAr = best.etaDays === 0 ? 'في نفس اليوم' : `خلال ${best.etaDays} يوم`
  return {
    quoteId: best.id,
    suggestionOnly: true,
    label: 'اقتراح فقط · Suggestion only',
    reason: oem ? `Lowest price for a genuine (OEM) part, delivered ${eta}.` : `No OEM quote; lowest aftermarket price, delivered ${eta}.`,
    reasonAr: oem ? `أقل سعر لقطعة أصلية مع توريد ${etaAr}.` : `لا يوجد عرض لقطعة أصلية؛ أقل سعر لقطعة بديلة مع توريد ${etaAr}.`,
  }
}

/* ── the customer's price validity ── */

/** Whether an approval at `now` comes after the price stopped being valid. */
export function partsPriceExpired(priceValidUntil: Date | string | null, now: Date): boolean {
  if (priceValidUntil === null) return true
  return now.getTime() > new Date(priceValidUntil).getTime()
}

/* ── 3-way match: PO ↔ GRN ↔ supplier invoice ── */

export interface MatchFacts {
  orderedUnitHalalas: number
  receivedQty: number
  invoicedQty: number | null
  invoicedUnitHalalas: number | null
}

/** One PO line. With no invoice yet it awaits one. A quantity mismatch is an
 *  invoiced quantity other than what was received (ok and damaged together:
 *  damaged goods are corrected by the supplier's credit note, never by editing
 *  the invoice); a price mismatch is an invoiced unit price other than the
 *  order's. */
export function matchLine(f: MatchFacts): Pick<ThreeWayMatchLine, 'qtyMismatch' | 'priceMismatch' | 'status'> {
  if (f.invoicedQty === null || f.invoicedUnitHalalas === null) {
    return { qtyMismatch: false, priceMismatch: false, status: 'awaiting_invoice' }
  }
  const qtyMismatch = f.invoicedQty !== f.receivedQty
  const priceMismatch = f.invoicedUnitHalalas !== f.orderedUnitHalalas
  return { qtyMismatch, priceMismatch, status: qtyMismatch || priceMismatch ? 'mismatch' : 'matched' }
}

export function matchStatus(lines: readonly Pick<ThreeWayMatchLine, 'status'>[]): ThreeWayMatchLine['status'] {
  if (lines.some((l) => l.status === 'mismatch')) return 'mismatch'
  if (lines.length === 0 || lines.some((l) => l.status === 'awaiting_invoice')) return 'awaiting_invoice'
  return 'matched'
}

/** What the supplier is expected to credit for returned units: the order
 *  price before VAT, the VAT 15% on it shown separately, and the total —
 *  computed exactly as a document's totals are (`computeInvoiceTotals`). */
export function expectedCreditHalalas(qty: number, unitHalalas: number): MoneyTriple {
  const t = computeInvoiceTotals([{ qty, unitPriceHalalas: unitHalalas }])
  return { subtotalHalalas: t.subtotalHalalas, vatHalalas: t.taxHalalas, totalHalalas: t.totalHalalas }
}

/* ── the eight-step stepper (P1) ── */

export function partsStep(status: PartsRequestStatus, states: readonly PartsLineState[]): PartsStep {
  const live = states.filter((s) => s !== 'declined')
  if (live.length > 0 && live.every((s) => s === 'issued' || s.startsWith('returned'))) return 'issue'
  if (live.some((s) => s === 'received' || s === 'waiting_replacement' || s === 'issued')) return 'receiving'
  if (live.some((s) => s === 'ordered')) return 'purchase_order'
  if (status === 'sent_to_customer') return 'customer_approval'
  if (status === 'customer_approved') return live.some((s) => s === 'picked') ? 'purchase_order' : 'issue'
  if (live.some((s) => s === 'picked')) return 'pick'
  if (live.some((s) => s === 'rfq')) return 'supplier_quotes'
  return 'stock_check'
}
