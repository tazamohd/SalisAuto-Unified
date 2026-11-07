/** Payment terms (finance F1-05): Odoo's `account.payment.term`.
 *
 *  A term is a list of lines. Each line says how much of an invoice falls due
 *  (a fixed amount, a percent of the total, or the balance left after the
 *  other lines) and when (`days` after the invoice date, moved to the last day
 *  of that month when `endOfMonth`). A term has exactly one balance line, so
 *  every halala of the invoice falls due on some date.
 *
 *  Money is integer halalas. `computeDueDate` and `paymentTermSchedule` are
 *  pure: the server calls them when it issues an invoice or a bill, and the
 *  app can call them to preview a due date.
 */
import { z } from 'zod'
import { isoDate, nonEmpty } from '../primitives'

/** How a term line measures its share, with English and Arabic labels. */
export const PAYMENT_TERM_VALUE_TYPES = [
  { value: 'balance', en: 'Balance', ar: 'الرصيد المتبقي' },
  { value: 'percent', en: 'Percent', ar: 'نسبة مئوية' },
  { value: 'fixed', en: 'Fixed amount', ar: 'مبلغ ثابت' },
] as const
export type PaymentTermValueType = (typeof PAYMENT_TERM_VALUE_TYPES)[number]['value']
const VALUE_TYPE_VALUES = PAYMENT_TERM_VALUE_TYPES.map((t) => t.value) as [PaymentTermValueType, ...PaymentTermValueType[]]

/** Days after the invoice date, up to ten years. */
const MAX_TERM_DAYS = 3650

export const paymentTermLine = z
  .object({
    valueType: z.enum(VALUE_TYPE_VALUES),
    /** The amount of a `fixed` line, in halalas. */
    valueHalalas: z.number().int().positive().optional(),
    /** The share of a `percent` line, above 0 and at most 100. */
    percent: z.number().positive().max(100).optional(),
    days: z.number().int().min(0).max(MAX_TERM_DAYS),
    endOfMonth: z.boolean(),
  })
  .strict()
  .superRefine((line, ctx) => {
    if (line.valueType === 'fixed' && line.valueHalalas === undefined) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'A fixed line needs its amount in halalas.', path: ['valueHalalas'] })
    }
    if (line.valueType === 'percent' && line.percent === undefined) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'A percent line needs its percent.', path: ['percent'] })
    }
    if (line.valueType !== 'fixed' && line.valueHalalas !== undefined) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Only a fixed line carries an amount.', path: ['valueHalalas'] })
    }
    if (line.valueType !== 'percent' && line.percent !== undefined) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Only a percent line carries a percent.', path: ['percent'] })
    }
  })
export type PaymentTermLine = z.infer<typeof paymentTermLine>

/** A term's lines: at least one, exactly one `balance` line, and the percent
 *  lines together at most 100. */
export const paymentTermLines = z
  .array(paymentTermLine)
  .min(1, 'A payment term needs at least one line.')
  .max(20)
  .superRefine((lines, ctx) => {
    const balances = lines.filter((l) => l.valueType === 'balance').length
    if (balances !== 1) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'A payment term has exactly one balance line.' })
    }
    const percent = lines.reduce((sum, l) => sum + (l.valueType === 'percent' ? (l.percent ?? 0) : 0), 0)
    if (percent > 100 + 1e-9) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'The percent lines of a payment term add up to more than 100.' })
    }
  })

const paymentTermShape = z.object({
  name: nonEmpty.max(200),
  nameAr: z.string().trim().max(200).optional().nullable(),
  lines: paymentTermLines,
  active: z.boolean().optional(),
  odooExternalId: z.string().trim().max(128).optional().nullable(),
})

export const paymentTermCreate = paymentTermShape
export const paymentTermUpdate = paymentTermShape.partial()
export type PaymentTermCreate = z.infer<typeof paymentTermCreate>
export type PaymentTermUpdate = z.infer<typeof paymentTermUpdate>

/** What `computeDueDate` and `paymentTermSchedule` read of a term. */
export interface PaymentTermLike {
  lines: readonly PaymentTermLine[]
}

function parseIsoDate(value: string): Date {
  if (!isoDate.safeParse(value).success) throw new RangeError(`expected YYYY-MM-DD, got ${value}`)
  const [y, m, d] = value.split('-').map(Number) as [number, number, number]
  const date = new Date(Date.UTC(y, m - 1, d))
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    throw new RangeError(`not a calendar date: ${value}`)
  }
  return date
}

const isoOf = (date: Date): string => date.toISOString().slice(0, 10)

/** When one line falls due: `days` after the invoice date, then the last day
 *  of that month when `endOfMonth` (Odoo's "end of month" option). */
export function lineDueDate(invoiceDate: string, line: Pick<PaymentTermLine, 'days' | 'endOfMonth'>): string {
  const date = parseIsoDate(invoiceDate)
  date.setUTCDate(date.getUTCDate() + line.days)
  if (line.endOfMonth) {
    /* Day 0 of the next month is the last day of this one. */
    return isoOf(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)))
  }
  return isoOf(date)
}

/** The invoice's due date under `term`: the latest of its lines' due dates.
 *  No term (or a term with no lines) is immediate payment — the invoice date. */
export function computeDueDate(invoiceDate: string, term: PaymentTermLike | null | undefined): string {
  parseIsoDate(invoiceDate)
  if (!term || term.lines.length === 0) return invoiceDate
  return term.lines.map((line) => lineDueDate(invoiceDate, line)).reduce((a, b) => (b > a ? b : a))
}

export interface PaymentTermInstalment {
  dueDate: string
  amountHalalas: number
}

/** The instalments `totalHalalas` falls due in under `term`, one per line in
 *  the term's order. Fixed lines take their amount and percent lines their
 *  rounded share, each capped at what is left; the balance line takes the
 *  remainder, so the amounts are integers that sum exactly to the total. A
 *  negative total (a refund) is scheduled by its magnitude and keeps its sign.
 *  No term is one instalment due on the invoice date. */
export function paymentTermSchedule(
  totalHalalas: number,
  invoiceDate: string,
  term: PaymentTermLike | null | undefined,
): PaymentTermInstalment[] {
  if (!Number.isInteger(totalHalalas)) throw new RangeError(`halalas must be an integer, got ${totalHalalas}`)
  parseIsoDate(invoiceDate)
  if (!term || term.lines.length === 0) return [{ dueDate: invoiceDate, amountHalalas: totalHalalas }]
  const sign = totalHalalas < 0 ? -1 : 1
  const total = Math.abs(totalHalalas)
  let left = total
  const amounts = term.lines.map((line) => {
    if (line.valueType === 'balance') return 0
    const wanted =
      line.valueType === 'fixed' ? (line.valueHalalas ?? 0) : Math.round((total * (line.percent ?? 0)) / 100)
    const amount = Math.min(Math.max(wanted, 0), left)
    left -= amount
    return amount
  })
  const balanceIndex = term.lines.findIndex((line) => line.valueType === 'balance')
  /* A term without a balance line is refused by the contract; scheduling one
   * anyway puts the remainder on its last line so no halala is lost. */
  const remainderIndex = balanceIndex >= 0 ? balanceIndex : amounts.length - 1
  amounts[remainderIndex] = (amounts[remainderIndex] ?? 0) + left
  return term.lines.map((line, index) => ({
    dueDate: lineDueDate(invoiceDate, line),
    amountHalalas: sign * (amounts[index] ?? 0) + 0,
  }))
}
