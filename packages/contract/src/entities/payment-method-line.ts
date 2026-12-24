/** Payment method lines (finance F1-07): Odoo's `account.payment.method.line`.
 *
 *  A line says how money of one method (`Cash`, `Mada`, `Bank transfer`, …)
 *  moves through one journal in one direction (`inbound` from a customer,
 *  `outbound` to a supplier or back to a customer), and on which account the
 *  money waits: the line's own `paymentAccountId` when set (cash is immediate,
 *  so the cash lines name the journal's own account), else the outstanding
 *  account of that direction (the `outstandingReceipts` / `outstandingPayments`
 *  roles) until the bank statement says it arrived (F2-06).
 *
 *  A line with a branch wins over the organization's line for the same
 *  journal, method and direction.
 */
import { z } from 'zod'
import { nonEmpty } from '../primitives'
import { STORE_CREDIT_METHOD, paymentMethod } from './payment'

const id = z.string().min(1).max(26)

/** Odoo's `payment_type`, with English and Arabic labels. */
export const PAYMENT_TYPES = [
  { value: 'inbound', en: 'Receive money', ar: 'استلام مبلغ' },
  { value: 'outbound', en: 'Send money', ar: 'إرسال مبلغ' },
] as const
export type PaymentType = (typeof PAYMENT_TYPES)[number]['value']
export const PAYMENT_TYPE_VALUES = PAYMENT_TYPES.map((t) => t.value) as [PaymentType, ...PaymentType[]]

/** The method codes a line can carry: the counter's tender list
 *  (`paymentMethod`) plus Odoo's generic `manual`. */
export const PAYMENT_METHOD_CODES = [...paymentMethod.options, 'manual'] as const
export type PaymentMethodCode = (typeof PAYMENT_METHOD_CODES)[number]
export const paymentMethodCode = z.enum(PAYMENT_METHOD_CODES as unknown as [PaymentMethodCode, ...PaymentMethodCode[]])

/** The English and Arabic names of each method code. */
export const PAYMENT_METHOD_LABELS: Readonly<Record<PaymentMethodCode, { en: string; ar: string }>> = {
  Cash: { en: 'Cash', ar: 'نقدًا' },
  Mada: { en: 'Mada', ar: 'مدى' },
  Visa: { en: 'Visa', ar: 'فيزا' },
  Mastercard: { en: 'Mastercard', ar: 'ماستركارد' },
  Credit: { en: 'Credit card', ar: 'بطاقة ائتمان' },
  'Bank transfer': { en: 'Bank transfer', ar: 'تحويل بنكي' },
  'Bank Transfer': { en: 'Bank transfer', ar: 'تحويل بنكي' },
  Cheque: { en: 'Cheque', ar: 'شيك' },
  manual: { en: 'Manual', ar: 'يدوي' },
}

const lineFields = {
  journalId: id,
  methodCode: paymentMethodCode,
  paymentType: z.enum(PAYMENT_TYPE_VALUES),
  name: nonEmpty.max(200),
  nameAr: z.string().trim().max(200).nullable().optional(),
  /** NULL: the outstanding account of the line's direction. */
  paymentAccountId: id.nullable().optional(),
  /** The branch a branch line is for (the row's `branch_id`); NULL or absent:
   *  an organization-level line. Named apart from `branchId`, which the
   *  generic router owns and stamps from the caller. */
  lineBranchId: id.nullable().optional(),
  sequence: z.number().int().min(0).max(10_000).default(10),
  active: z.boolean().default(true),
}

export const paymentMethodLineCreate = z.object(lineFields)

/** Unknown keys are stripped (the app sends `_version`). The journal, method
 *  and direction are what the line *is*; a different one is a new line. */
export const paymentMethodLineUpdate = z
  .object({
    name: lineFields.name,
    nameAr: lineFields.nameAr,
    paymentAccountId: lineFields.paymentAccountId,
    sequence: lineFields.sequence,
    active: z.boolean(),
  })
  .partial()

export type PaymentMethodLineCreate = z.infer<typeof paymentMethodLineCreate>
export type PaymentMethodLineUpdate = z.infer<typeof paymentMethodLineUpdate>

/** The tender a counter route records (free text: a gateway records
 *  `Card (<gateway>)`) as a method-line code: an exact code as is, a card
 *  gateway as a credit card, anything else as cash — where every payment
 *  posted before journals existed went. Store credit has no method line (no
 *  setting may point it at another account), so asking for its code is a bug
 *  and throws rather than recording cash that never arrived. */
export function methodCodeOf(method: string): PaymentMethodCode {
  if (method === STORE_CREDIT_METHOD) throw new Error('store credit has no payment method line')
  if ((PAYMENT_METHOD_CODES as readonly string[]).includes(method)) return method as PaymentMethodCode
  return /^card\b/i.test(method) ? 'Credit' : 'Cash'
}
