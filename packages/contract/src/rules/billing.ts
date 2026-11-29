/** Pure rules of billing core (C3). The server calls these inside its
 *  transactions; tests pin them. Money is integer halalas. */
import type { BillingStatus, InvoiceKind } from '../entities/billing'
import { VAT_RATE_BPS, computeInvoiceTotals } from './money'

/* ── kind and status ── */

/** The ZATCA profile an invoice kind is issued under. */
export function profileOfKind(kind: InvoiceKind): 'standard' | 'simplified' {
  return kind === 'b2b' ? 'standard' : 'simplified'
}

/** The kind a draft takes when none was set: a buyer VAT number makes it B2B. */
export function defaultKind(buyerVatNumber: string | null | undefined): InvoiceKind {
  return buyerVatNumber ? 'b2b' : 'b2c'
}

/** Why a draft of this kind cannot be submitted, or null. */
export function kindRefusal(
  kind: InvoiceKind,
  facts: { buyerVatNumber: string | null; hasBuyerAddress: boolean },
): { field: string; en: string; ar: string } | null {
  if (kind === 'b2b' && !facts.buyerVatNumber) {
    return {
      field: 'buyerVatNumber',
      en: 'A B2B (standard) tax invoice needs the buyer’s VAT number.',
      ar: 'تحتاج الفاتورة الضريبية للمنشآت (القياسية) إلى الرقم الضريبي للمشتري.',
    }
  }
  if (kind === 'b2b' && !facts.hasBuyerAddress) {
    return {
      field: 'buyerAddress',
      en: 'A B2B (standard) tax invoice needs the buyer’s national address.',
      ar: 'تحتاج الفاتورة الضريبية للمنشآت (القياسية) إلى العنوان الوطني للمشتري.',
    }
  }
  return null
}

/** The one billing status, from the invoice's own columns. Null for a
 *  document outside the machine: a Phase-1 invoice (issued before the org was
 *  onboarded, never sent to the authority) or a cancelled draft. */
export function billingStatusOf(invoice: {
  status: string
  zatcaStatus: string | null
  issuedAt: Date | string | null
}): BillingStatus | null {
  if (invoice.zatcaStatus === 'cleared' || invoice.zatcaStatus === 'reported') return 'cleared'
  if (invoice.zatcaStatus === 'rejected') return 'rejected'
  if (invoice.zatcaStatus === 'pending_clearance' || invoice.zatcaStatus === 'pending_reporting') return 'sending'
  if (invoice.status === 'draft' && !invoice.issuedAt) return 'draft'
  return null
}

/** The settlement columns a cleared invoice may still change. Everything else
 *  on the row is frozen by the database (`drizzle/0173`). */
export const CLEARED_INVOICE_BOOKKEEPING_COLUMNS = [
  'status',
  'paid_halalas',
  'credited_halalas',
  'credit_applied_halalas',
  'updated_at',
  'updated_by',
  'version',
] as const

/** The payment statuses a cleared invoice may move between. */
export const CLEARED_INVOICE_PAYMENT_STATUSES = ['unpaid', 'partial', 'paid', 'overdue', 'credited'] as const

/* ── allocation ── */

export interface OpenInvoiceFacts {
  invoiceId: string
  dueDate: string
  issuedAt: string | null
  balanceHalalas: number
}

/** Oldest first: by due date, then issue date, then id. */
export function compareOldestFirst(a: OpenInvoiceFacts, b: OpenInvoiceFacts): number {
  if (a.dueDate !== b.dueDate) return a.dueDate < b.dueDate ? -1 : 1
  const ai = a.issuedAt ?? ''
  const bi = b.issuedAt ?? ''
  if (ai !== bi) return ai < bi ? -1 : 1
  return a.invoiceId < b.invoiceId ? -1 : a.invoiceId > b.invoiceId ? 1 : 0
}

/** Spreads `availableHalalas` over the open invoices oldest first, each up to
 *  its balance. What is left stays on the payment. */
export function planOldestFirst(
  open: readonly OpenInvoiceFacts[],
  availableHalalas: number,
): { invoiceId: string; amountHalalas: number }[] {
  if (!Number.isSafeInteger(availableHalalas) || availableHalalas < 0) throw new RangeError('availableHalalas')
  let left = availableHalalas
  const out: { invoiceId: string; amountHalalas: number }[] = []
  for (const inv of [...open].sort(compareOldestFirst)) {
    if (left <= 0) break
    if (inv.balanceHalalas <= 0) continue
    const take = Math.min(left, inv.balanceHalalas)
    out.push({ invoiceId: inv.invoiceId, amountHalalas: take })
    left -= take
  }
  return out
}

/** Why an explicit allocation list is refused, or null. */
export function checkExplicitAllocations(
  wanted: readonly { invoiceId: string; amountHalalas: number }[],
  open: ReadonlyMap<string, number>,
  availableHalalas: number,
): { field: string; en: string; ar: string } | null {
  const seen = new Set<string>()
  let sum = 0
  for (const [index, w] of wanted.entries()) {
    if (seen.has(w.invoiceId)) {
      return {
        field: `allocations.${index}.invoiceId`,
        en: 'An invoice appears twice in this allocation.',
        ar: 'تتكرر الفاتورة في هذا التوزيع.',
      }
    }
    seen.add(w.invoiceId)
    const balance = open.get(w.invoiceId)
    if (balance === undefined) {
      return {
        field: `allocations.${index}.invoiceId`,
        en: 'That invoice is not an open cleared invoice of this payer.',
        ar: 'هذه الفاتورة ليست فاتورة معتمدة مفتوحة لهذا الدافع.',
      }
    }
    if (w.amountHalalas > balance) {
      return {
        field: `allocations.${index}.amountHalalas`,
        en: 'An allocation cannot exceed what is open on the invoice.',
        ar: 'لا يتجاوز التوزيع المبلغ المفتوح على الفاتورة.',
      }
    }
    sum += w.amountHalalas
  }
  if (sum > availableHalalas) {
    return {
      field: 'allocations',
      en: 'The allocations add up to more than is left on the payment.',
      ar: 'مجموع التوزيعات أكبر من المتبقي على الدفعة.',
    }
  }
  return null
}

/* ── amount-based credit (short pay, dispute) ── */

/** The net and VAT of a credit of exactly `grossHalalas` incl. VAT 15%, with
 *  VAT computed from the net exactly as `computeInvoiceTotals` does. Null when
 *  no net amount reaches that gross to the halala (VAT rounding skips some
 *  values); the caller then refuses rather than issue a note that does not
 *  say what was agreed. */
export function creditFromGross(grossHalalas: number): { netHalalas: number; vatHalalas: number } | null {
  if (!Number.isSafeInteger(grossHalalas) || grossHalalas <= 0) return null
  const guess = Math.floor((grossHalalas * 10_000) / (10_000 + VAT_RATE_BPS))
  for (let net = Math.max(1, guess - 2); net <= guess + 2; net += 1) {
    const t = computeInvoiceTotals([{ qty: 1, unitPriceHalalas: net }])
    if (t.totalHalalas === grossHalalas) return { netHalalas: net, vatHalalas: t.taxHalalas }
  }
  return null
}

/* ── exposure ── */

const DAY_MS = 86_400_000

export interface ExposureFacts {
  usedHalalas: number
  limitHalalas: number | null
  onHold: boolean
  overdue: boolean
  oldestOverdueDays: number | null
}

/** A partner's exposure from its open cleared invoices. `today` is a
 *  YYYY-MM-DD; an invoice is overdue when its due date is before today. */
export function computeExposure(
  open: readonly { dueDate: string; balanceHalalas: number }[],
  partner: { limitHalalas: number | null; onHold: boolean },
  today: string,
): ExposureFacts {
  let used = 0
  let oldest: string | null = null
  for (const inv of open) {
    if (inv.balanceHalalas <= 0) continue
    used += inv.balanceHalalas
    if (inv.dueDate < today && (oldest === null || inv.dueDate < oldest)) oldest = inv.dueDate
  }
  const days = oldest === null ? null : Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${oldest}T00:00:00Z`)) / DAY_MS)
  return { usedHalalas: used, limitHalalas: partner.limitHalalas, onHold: partner.onHold, overdue: oldest !== null, oldestOverdueDays: days }
}

/** Whether `extraHalalas` more would take the partner over its credit limit.
 *  No limit set: never. A hold is reported beside it, not folded into it. */
export function wouldExceed(exposure: Pick<ExposureFacts, 'usedHalalas' | 'limitHalalas'>, extraHalalas: number): boolean {
  if (exposure.limitHalalas === null) return false
  return exposure.usedHalalas + extraHalalas > exposure.limitHalalas
}

/** The shortfall a short pay records: what remains of the invoice after the
 *  payer's money and any credit already applied. Null when the payer paid in
 *  full or more than is due. */
export function shortfallOf(invoice: { totalHalalas: number; creditAppliedHalalas: number }, receivedHalalas: number): number | null {
  const due = invoice.totalHalalas - invoice.creditAppliedHalalas
  const shortfall = due - receivedHalalas
  return shortfall > 0 ? shortfall : null
}
