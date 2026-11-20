/** Taxes (finance F1-06): Odoo's `account.tax`, with simplified tax grids.
 *
 *  A tax is a record the organization owns: a code (`VAT15S`), a bilingual
 *  name, what it applies to (sales, purchases, none), how it is measured (a
 *  percent in basis points, or a fixed amount in halalas), the stored
 *  e-invoice category (`treatment`) and the accounts its postings go to. A
 *  *grid* is a box of the VAT return a tax's base or amount reports into
 *  (Odoo's tax tags, simplified).
 *
 *  The treatment is a stored category only. Nothing in this module calls or
 *  models a clearance with the tax authority.
 *
 *  Money is integer halalas; a percent is integer basis points (1500 = 15 %).
 *  `taxAmountHalalas` is pure and rounds half-up once, as `money.ts` does.
 */
import { z } from 'zod'
import { nonEmpty } from '../primitives'

const id = z.string().min(1).max(26)

/** Odoo's `type_tax_use`, with English and Arabic labels. */
export const TAX_TYPE_USES = [
  { value: 'sale', en: 'Sales', ar: 'المبيعات' },
  { value: 'purchase', en: 'Purchases', ar: 'المشتريات' },
  { value: 'none', en: 'None', ar: 'بدون' },
] as const
export type TaxTypeUse = (typeof TAX_TYPE_USES)[number]['value']
export const TAX_TYPE_USE_VALUES = TAX_TYPE_USES.map((t) => t.value) as [TaxTypeUse, ...TaxTypeUse[]]

/** Odoo's `amount_type` (the two a garage uses). */
export const TAX_AMOUNT_TYPES = [
  { value: 'percent', en: 'Percentage of price', ar: 'نسبة من السعر' },
  { value: 'fixed', en: 'Fixed amount', ar: 'مبلغ ثابت' },
] as const
export type TaxAmountType = (typeof TAX_AMOUNT_TYPES)[number]['value']
export const TAX_AMOUNT_TYPE_VALUES = TAX_AMOUNT_TYPES.map((t) => t.value) as [TaxAmountType, ...TaxAmountType[]]

/** The stored category of a tax, with English and Arabic labels. */
export const TAX_TREATMENTS = [
  { value: 'standard', en: 'Standard rated', ar: 'خاضع للنسبة الأساسية' },
  { value: 'zero_rated', en: 'Zero rated', ar: 'خاضع لنسبة الصفر' },
  { value: 'exempt', en: 'Exempt', ar: 'معفى' },
  { value: 'out_of_scope', en: 'Out of scope', ar: 'خارج النطاق' },
] as const
export type TaxTreatmentValue = (typeof TAX_TREATMENTS)[number]['value']
export const TAX_TREATMENT_VALUES = TAX_TREATMENTS.map((t) => t.value) as [TaxTreatmentValue, ...TaxTreatmentValue[]]

/** Which side of a return box a grid is: the taxable base or the tax. */
export const TAX_GRID_KINDS = [
  { value: 'base', en: 'Base', ar: 'الوعاء' },
  { value: 'tax', en: 'Tax', ar: 'الضريبة' },
] as const
export type TaxGridKind = (typeof TAX_GRID_KINDS)[number]['value']
export const TAX_GRID_KIND_VALUES = TAX_GRID_KINDS.map((t) => t.value) as [TaxGridKind, ...TaxGridKind[]]

/** Whether a grid line comes from an invoice or from a refund. */
export const TAX_GRID_APPLIES_TO = ['invoice', 'refund'] as const
export type TaxGridAppliesTo = (typeof TAX_GRID_APPLIES_TO)[number]

const BPS_DIVISOR = 10_000n

/** The tax on `baseHalalas`, rounded half away from zero once.
 *
 *  A `percent` tax is `base × bps / 10 000`, exact in BigInt; a `fixed` tax is
 *  `amountBps` halalas whatever the base. A zero or negative-free input of 0
 *  gives 0. */
export function taxAmountHalalas(
  baseHalalas: number,
  tax: { amountType: TaxAmountType; amountBps: number },
): number {
  if (!Number.isSafeInteger(baseHalalas)) throw new RangeError('baseHalalas must be an integer count of halalas')
  if (!Number.isSafeInteger(tax.amountBps) || tax.amountBps < 0) {
    throw new RangeError('amountBps must be a non-negative integer')
  }
  if (tax.amountType === 'fixed') return tax.amountBps
  const n = BigInt(baseHalalas) * BigInt(tax.amountBps)
  const negative = n < 0n
  const abs = negative ? -n : n
  const q = (abs + BPS_DIVISOR / 2n) / BPS_DIVISOR
  const out = negative ? -q : q
  if (out > BigInt(Number.MAX_SAFE_INTEGER) || out < -BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError('tax amount exceeds the safe-integer range')
  }
  return Number(out)
}

const amountBps = z.number().int().min(0).max(1_000_000_000)

const taxFields = {
  code: nonEmpty.max(16),
  name: nonEmpty.max(200),
  nameAr: z.string().trim().max(200).nullable().optional(),
  typeTaxUse: z.enum(TAX_TYPE_USE_VALUES),
  amountType: z.enum(TAX_AMOUNT_TYPE_VALUES).default('percent'),
  /** Basis points for `percent` (1500 = 15 %), halalas for `fixed`. */
  amountBps,
  treatment: z.enum(TAX_TREATMENT_VALUES),
  accountId: id.nullable().optional(),
  refundAccountId: id.nullable().optional(),
  priceInclude: z.boolean().default(false),
  sequence: z.number().int().min(0).max(10_000).default(0),
  active: z.boolean().default(true),
}

/** A percent tax is at most 100 % (10 000 bps). */
const percentWithinHundred = (v: { amountType?: TaxAmountType; amountBps?: number }) =>
  v.amountType !== 'percent' || v.amountBps === undefined || v.amountBps <= 10_000

export const accountTaxCreate = z
  .object(taxFields)
  .refine(percentWithinHundred, { message: 'A percent tax is at most 100 %.', path: ['amountBps'] })

/** Unknown keys are stripped (the app sends `_version`). */
export const accountTaxUpdate = z
  .object({
    code: taxFields.code,
    name: taxFields.name,
    nameAr: taxFields.nameAr,
    typeTaxUse: taxFields.typeTaxUse,
    amountType: z.enum(TAX_AMOUNT_TYPE_VALUES),
    amountBps,
    treatment: taxFields.treatment,
    accountId: taxFields.accountId,
    refundAccountId: taxFields.refundAccountId,
    priceInclude: z.boolean(),
    /* The bare number, not `taxFields.sequence`: that one carries
     * `.default(0)`, and zod 4 applies a default through `.partial()`, so an
     * update that never mentioned `sequence` would reset it to 0. */
    sequence: z.number().int().min(0).max(10_000),
    active: z.boolean(),
  })
  .partial()
  .refine(percentWithinHundred, { message: 'A percent tax is at most 100 %.', path: ['amountBps'] })

export type AccountTaxCreate = z.infer<typeof accountTaxCreate>
export type AccountTaxUpdate = z.infer<typeof accountTaxUpdate>

/** A grid of the VAT return: the shape the read-only `accounting/tax-grids`
 *  collection returns. */
export const taxGrid = z.object({
  id,
  code: z.string().min(1).max(32),
  name: z.string(),
  nameAr: z.string().nullable(),
  kind: z.enum(TAX_GRID_KIND_VALUES),
  sign: z.union([z.literal(-1), z.literal(1)]),
})
export type TaxGrid = z.infer<typeof taxGrid>

/** The English or Arabic label of a value in one of the label lists above. */
export function taxLabel<T extends string>(
  list: readonly { value: T; en: string; ar: string }[],
  value: string | null | undefined,
  locale: 'en' | 'ar',
): string {
  const found = list.find((item) => item.value === value)
  return found ? found[locale] : ''
}
