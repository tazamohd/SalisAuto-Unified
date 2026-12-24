/** Payments (finance F1-07): Odoo's `account.payment` and its Register Payment
 *  wizard.
 *
 *  A payment is one movement of money with one partner: `inbound` (a customer
 *  pays) or `outbound` (the garage pays a supplier, or pays a customer back).
 *  It posts one entry — Dr the method line's account (or the outstanding
 *  account) / Cr the partner's receivable for an inbound payment, the mirror
 *  for an outbound one — and its receivable or payable line is then matched
 *  against the documents it pays. Whatever is not matched stays open on the
 *  partner (on account).
 *
 *  `state`: `in_process` while the money waits on an outstanding account (a
 *  card or a transfer until the bank statement, F2-06), `paid` when the
 *  account is the journal's own (cash), `canceled` once reversed. `draft` and
 *  `rejected` are Odoo's words, kept for the importer (F1-08) and the bank
 *  side; nothing here writes them.
 *
 *  Money is integer halalas.
 */
import { z } from 'zod'
import { halalas, isoDate } from '../primitives'
import { PAYMENT_TYPE_VALUES, paymentMethodCode } from './payment-method-line'

const id = z.string().min(1).max(26)

/** Odoo's `partner_type`, with English and Arabic labels. */
export const PARTNER_TYPES = [
  { value: 'customer', en: 'Customer', ar: 'عميل' },
  { value: 'supplier', en: 'Vendor', ar: 'مورد' },
] as const
export type PartnerType = (typeof PARTNER_TYPES)[number]['value']
export const PARTNER_TYPE_VALUES = PARTNER_TYPES.map((t) => t.value) as [PartnerType, ...PartnerType[]]

/** Odoo's payment `state`, with English and Arabic labels. */
export const ACCOUNT_PAYMENT_STATES = [
  { value: 'draft', en: 'Draft', ar: 'مسودة' },
  { value: 'in_process', en: 'In process', ar: 'قيد المعالجة' },
  { value: 'paid', en: 'Paid', ar: 'مدفوع' },
  { value: 'canceled', en: 'Canceled', ar: 'ملغى' },
  { value: 'rejected', en: 'Rejected', ar: 'مرفوض' },
] as const
export type AccountPaymentState = (typeof ACCOUNT_PAYMENT_STATES)[number]['value']
export const ACCOUNT_PAYMENT_STATE_VALUES = ACCOUNT_PAYMENT_STATES.map((s) => s.value) as [
  AccountPaymentState,
  ...AccountPaymentState[],
]

/** What a payment mirrors when a counter route made it: the legacy row's table. */
export const ACCOUNT_PAYMENT_SOURCES = [
  'payment',
  'debit_note_payment',
  'credit_note_refund',
  'supplier_bill_payment',
  'register_payment',
  'wallet_cash_out',
  'wallet_cash_out_reversal',
] as const
export type AccountPaymentSource = (typeof ACCOUNT_PAYMENT_SOURCES)[number]

const memo = z.string().trim().max(500)
const reference = z.string().trim().max(64)

/** The shape of an `account_payments` row as the server writes it. The
 *  collection takes no write through the generic router: a payment is made by
 *  the wizard (`registerPaymentBody`) or by a counter route. */
export const accountPaymentCreate = z.object({
  paymentType: z.enum(PAYMENT_TYPE_VALUES),
  partnerType: z.enum(PARTNER_TYPE_VALUES),
  partnerId: id.nullable(),
  journalId: id,
  paymentMethodLineId: id.nullable(),
  amountHalalas: halalas.refine((v) => v > 0, 'a payment must be greater than zero'),
  paymentDate: isoDate,
  memo: memo.nullable().optional(),
  reference: reference.nullable().optional(),
})

/** Only the free text of a payment may change; the money never does (cancel
 *  it and register another). Unknown keys are stripped. */
export const accountPaymentUpdate = z.object({ memo: memo.nullable(), reference: reference.nullable() }).partial()

export type AccountPaymentCreate = z.infer<typeof accountPaymentCreate>
export type AccountPaymentUpdate = z.infer<typeof accountPaymentUpdate>

/** The Register Payment wizard (`POST /accounting/payments`).
 *
 *  Pick documents (`invoiceIds` for a customer's invoices, `billIds` for a
 *  vendor's bills) and the partner and the amount default from their open
 *  residuals; or name a partner alone for an on-account payment. An amount
 *  below the residuals pays part of them, oldest first; an amount above leaves
 *  the excess open on the partner. The journal and method line default from
 *  `method`, one of the method codes (else cash); a free-text tender is the
 *  counter's, not the wizard's. */
export const registerPaymentBody = z
  .object({
    partnerId: id.optional(),
    invoiceIds: z.array(id).max(100).optional(),
    billIds: z.array(id).max(100).optional(),
    paymentType: z.enum(PAYMENT_TYPE_VALUES),
    journalId: id.optional(),
    paymentMethodLineId: id.optional(),
    method: paymentMethodCode.optional(),
    amountHalalas: halalas.refine((v) => v > 0, 'a payment must be greater than zero').optional(),
    paymentDate: isoDate.optional(),
    memo: memo.optional(),
    reference: reference.optional(),
  })
  .superRefine((v, ctx) => {
    const invoices = v.invoiceIds?.length ?? 0
    const bills = v.billIds?.length ?? 0
    if (invoices > 0 && bills > 0) {
      ctx.addIssue({ code: 'custom', path: ['billIds'], message: 'Pay invoices or bills, not both in one payment.' })
    }
    if (invoices === 0 && bills === 0 && !v.partnerId) {
      ctx.addIssue({ code: 'custom', path: ['partnerId'], message: 'Choose a partner or the documents to pay.' })
    }
    if (invoices > 0 && v.paymentType !== 'inbound') {
      ctx.addIssue({ code: 'custom', path: ['paymentType'], message: 'A customer invoice is paid with an inbound payment.' })
    }
    if (bills > 0 && v.paymentType !== 'outbound') {
      ctx.addIssue({ code: 'custom', path: ['paymentType'], message: 'A vendor bill is paid with an outbound payment.' })
    }
  })
export type RegisterPaymentBody = z.infer<typeof registerPaymentBody>

/** The English or Arabic label of a value in one of the label lists above. */
export function paymentLabel<T extends string>(
  list: readonly { value: T; en: string; ar: string }[],
  value: string | null | undefined,
  locale: 'en' | 'ar',
): string {
  const found = list.find((item) => item.value === value)
  return found ? found[locale] : ''
}
