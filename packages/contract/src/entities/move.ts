/** Moves and items (finance F1-04): Odoo's `account.move` and
 *  `account.move.line` words on `journal_entries` and `journal_lines`.
 *
 *  A *move* is a journal entry: a plain entry, a customer invoice or refund,
 *  a vendor bill or refund. Its *state* is Odoo's lifecycle word (draft,
 *  posted, cancel), derived by the database from the entry's `status`. Its
 *  *payment state* and residual are not on the frozen entry at all: they live
 *  in the mutable twin `journal_entry_payment_state`, because a posted entry
 *  refuses UPDATE (`drizzle/0106`). The same split gives each reconcilable line
 *  a twin, `journal_line_reconcile_state`, holding its residual and matching
 *  number.
 *
 *  Money is integer halalas. The two functions below are pure: the server calls
 *  them when it creates the twin rows at posting, and F1-07's matching engine
 *  will call them when it moves a residual.
 */

/** Odoo's `move_type`, with English and Arabic labels. */
export const MOVE_TYPES = [
  { value: 'entry', en: 'Journal entry', ar: 'قيد يومية' },
  { value: 'out_invoice', en: 'Customer invoice', ar: 'فاتورة عميل' },
  { value: 'out_refund', en: 'Customer credit note', ar: 'إشعار دائن للعميل' },
  { value: 'in_invoice', en: 'Vendor bill', ar: 'فاتورة مورد' },
  { value: 'in_refund', en: 'Vendor credit note', ar: 'إشعار دائن من المورد' },
] as const
export type MoveType = (typeof MOVE_TYPES)[number]['value']
export const MOVE_TYPE_VALUES = MOVE_TYPES.map((t) => t.value) as readonly MoveType[]

/** Odoo's `payment_state`. `in_payment` and `reversed` are set by later flows
 *  (F1-07 matching, reversal); posting only ever writes `not_paid`. */
export const PAYMENT_STATES = [
  { value: 'not_paid', en: 'Not paid', ar: 'غير مدفوعة' },
  { value: 'partial', en: 'Partially paid', ar: 'مدفوعة جزئيًا' },
  { value: 'in_payment', en: 'In payment', ar: 'قيد الدفع' },
  { value: 'paid', en: 'Paid', ar: 'مدفوعة' },
  { value: 'reversed', en: 'Reversed', ar: 'معكوسة' },
] as const
export type PaymentState = (typeof PAYMENT_STATES)[number]['value']

/** Odoo's move `state`. */
export const MOVE_STATES = [
  { value: 'draft', en: 'Draft', ar: 'مسودة' },
  { value: 'posted', en: 'Posted', ar: 'مرحّل' },
  { value: 'cancel', en: 'Cancelled', ar: 'ملغى' },
] as const
export type MoveState = (typeof MOVE_STATES)[number]['value']

/** Whether a move type is a sales or purchase document, i.e. has a payment state. */
export const isInvoiceMoveType = (moveType: string): boolean => moveType !== 'entry' && MOVE_TYPE_VALUES.includes(moveType as MoveType)

/** The `state` the database derives from an entry's `status`. Mirrors the
 *  `journal_entry_state_sync` trigger (`drizzle/0150`), for rows that predate
 *  it and carry no stored state. */
export function moveStateOfStatus(status: string): MoveState {
  if (status === 'posted') return 'posted'
  if (status === 'cancelled' || status === 'reversed') return 'cancel'
  return 'draft'
}

export interface ResidualLine {
  accountId: string
  debitHalalas: number
  creditHalalas: number
}

/** The amount a move leaves open: the net of its lines on reconcilable
 *  accounts (receivable and payable), as a magnitude. An invoice's receivable
 *  line is a debit and a bill's payable line a credit; both leave a positive
 *  amount to settle, and so does a credit note's mirror-image line. A line on
 *  an account the map does not know, or that is not reconcilable, is ignored. */
export function computeResidual(
  lines: readonly ResidualLine[],
  accountsById: ReadonlyMap<string, { reconcile: boolean }> | Readonly<Record<string, { reconcile: boolean }>>,
): number {
  const reconcilable = (id: string): boolean =>
    (accountsById instanceof Map ? accountsById.get(id) : (accountsById as Record<string, { reconcile: boolean }>)[id])
      ?.reconcile === true
  let net = 0
  for (const line of lines) {
    if (reconcilable(line.accountId)) net += line.debitHalalas - line.creditHalalas
  }
  return Math.abs(net)
}

/** The payment state a residual implies for a move of `total` halalas:
 *  nothing settled is `not_paid`, everything settled is `paid`, anything
 *  between is `partial`. A zero total owes nothing and so reads `paid`. */
export function paymentStateOf(residualHalalas: number, totalHalalas: number): PaymentState {
  if (residualHalalas <= 0) return 'paid'
  if (residualHalalas >= totalHalalas) return 'not_paid'
  return 'partial'
}
