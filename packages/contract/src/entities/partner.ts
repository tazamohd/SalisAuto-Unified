/** Partners (finance F1-05): Odoo's `res.partner`, the one counterparty table.
 *
 *  Every customer and every supplier has exactly one partner, kept in step by
 *  database triggers (`drizzle/0151`): the partner is a mirror of the
 *  customer's or supplier's name, phone and e-mail, and the home of what
 *  accounting needs to know about the counterparty — its identification (VAT
 *  and commercial registration numbers, the Saudi National Address), its
 *  receivable / payable account overrides, its payment terms and credit limit.
 *
 *  The VAT number, CR number and National Address are *stored identifiers*,
 *  validated by shape only. Nothing here calls ZATCA, the Ministry of Commerce
 *  or Saudi Post.
 */
import { z } from 'zod'
import { crNumber, email, nonEmpty, vatNumber } from '../primitives'

const id = z.string().min(1).max(26)

/** Odoo's customer / vendor split, with English and Arabic labels. */
export const PARTNER_KINDS = [
  { value: 'customer', en: 'Customer', ar: 'عميل' },
  { value: 'vendor', en: 'Vendor', ar: 'مورد' },
  { value: 'both', en: 'Customer and vendor', ar: 'عميل ومورد' },
] as const
export type PartnerKind = (typeof PARTNER_KINDS)[number]['value']
export const PARTNER_KIND_VALUES = PARTNER_KINDS.map((k) => k.value) as [PartnerKind, ...PartnerKind[]]

/** Which receivable a customer's invoices post to: individuals to the
 *  individual receivable, corporate, insurer and fleet accounts to the
 *  corporate receivable (unless the partner names its own account). */
export const CUSTOMER_KINDS = [
  { value: 'individual', en: 'Individual', ar: 'فرد' },
  { value: 'corporate', en: 'Corporate', ar: 'شركة' },
  { value: 'insurer', en: 'Insurer', ar: 'شركة تأمين' },
  { value: 'fleet', en: 'Fleet', ar: 'أسطول' },
] as const
export type CustomerKind = (typeof CUSTOMER_KINDS)[number]['value']
export const CUSTOMER_KIND_VALUES = CUSTOMER_KINDS.map((k) => k.value) as [CustomerKind, ...CustomerKind[]]

/** The customer kinds whose invoices post to the corporate receivable. */
export function isCorporateCustomerKind(kind: string | null | undefined): boolean {
  return kind === 'corporate' || kind === 'insurer' || kind === 'fleet'
}

/** The partner's interface language (Odoo's `lang`). */
export const PARTNER_LANGS = ['ar', 'en'] as const
export type PartnerLang = (typeof PARTNER_LANGS)[number]

/** Whether a kind covers the customer / vendor side. */
export const partnerIsCustomer = (kind: string | null | undefined) => kind === 'customer' || kind === 'both'
export const partnerIsVendor = (kind: string | null | undefined) => kind === 'vendor' || kind === 'both'

/** ISO 13616 check: move the first four characters to the end, turn letters
 *  into numbers (A = 10 … Z = 35), and the result is 1 modulo 97. */
export function ibanChecksumValid(iban: string): boolean {
  const rearranged = iban.slice(4) + iban.slice(0, 4)
  let remainder = 0
  for (const ch of rearranged) {
    const code = ch.charCodeAt(0)
    const digits = code >= 65 && code <= 90 ? String(code - 55) : ch
    for (const d of digits) remainder = (remainder * 10 + Number(d)) % 97
  }
  return remainder === 1
}

/** A Saudi IBAN: `SA`, two check digits, twenty letters or digits (24 in all),
 *  passing the mod-97 check. Spaces are stripped and letters upper-cased. */
export const saudiIban = z
  .string()
  .transform((v) => v.replace(/\s/g, '').toUpperCase())
  .pipe(
    z
      .string()
      .regex(/^SA\d{2}[0-9A-Z]{20}$/, 'not a Saudi IBAN')
      .refine(ibanChecksumValid, 'the IBAN check digits do not match'),
  )

const text200 = z.string().trim().max(200)

/** The Saudi National Address (العنوان الوطني) as a partner stores it: every
 *  part optional (a partner is often recorded before its address is known),
 *  unlike `nationalAddress` (registration), which requires the parts. Every
 *  text field has an optional Arabic twin. */
export const partnerNationalAddress = z.object({
  buildingNumber: z.string().regex(/^\d{4}$/, 'a building number is 4 digits').optional().nullable(),
  street: text200.optional().nullable(),
  streetAr: text200.optional().nullable(),
  district: text200.optional().nullable(),
  districtAr: text200.optional().nullable(),
  city: text200.optional().nullable(),
  cityAr: text200.optional().nullable(),
  postalCode: z.string().regex(/^\d{5}$/, 'a postal code is 5 digits').optional().nullable(),
  additionalNumber: z.string().regex(/^\d{4}$/, 'an additional number is 4 digits').optional().nullable(),
  unitNumber: z.string().trim().max(16).optional().nullable(),
  /** Four letters and four digits, e.g. `RRRD2929`. */
  shortAddress: z
    .string()
    .transform((v) => v.replace(/\s/g, '').toUpperCase())
    .pipe(z.string().regex(/^[A-Z]{4}\d{4}$/, 'a short address is 4 letters and 4 digits'))
    .optional()
    .nullable(),
})
export type PartnerNationalAddress = z.infer<typeof partnerNationalAddress>

const partnerShape = z
  .object({
    kind: z.enum(PARTNER_KIND_VALUES),
    isCompany: z.boolean().optional(),
    name: nonEmpty.max(200),
    nameAr: text200.optional().nullable(),
    /** A short code, unique in the organization when set. */
    ref: z.string().trim().min(1).max(32).optional().nullable(),
    active: z.boolean().optional(),
    odooExternalId: z.string().trim().max(128).optional().nullable(),
    /* B2 identification */
    vatNumber: vatNumber.optional().nullable(),
    crNumber: crNumber.optional().nullable(),
    email: email.optional().nullable(),
    phone: z.string().trim().max(32).optional().nullable(),
    website: z.string().trim().max(254).optional().nullable(),
    lang: z.enum(PARTNER_LANGS).optional().nullable(),
    /* B3 customer accounting */
    customerKind: z.enum(CUSTOMER_KIND_VALUES).optional(),
    receivableAccountId: id.optional().nullable(),
    creditLimitHalalas: z.number().int().min(0).optional().nullable(),
    paymentTermId: id.optional().nullable(),
    /* B4 vendor accounting */
    payableAccountId: id.optional().nullable(),
    supplierPaymentTermId: id.optional().nullable(),
    bankName: text200.optional().nullable(),
    iban: saudiIban.optional().nullable(),
  })
  .merge(partnerNationalAddress)

export const partnerCreate = partnerShape
export const partnerUpdate = partnerShape.partial()
export type PartnerCreate = z.infer<typeof partnerCreate>
export type PartnerUpdate = z.infer<typeof partnerUpdate>

/** Who is given a partner's accounting and registration fields, as grants the
 *  caller holds any one of. The server redacts and refuses by these; the
 *  accounting card hides by them.
 *
 *  `accounting` fields decide what a counterparty may owe and where it posts:
 *  seen with `accounting:v`, changed with a write or approve grant there.
 *  `registration` fields print on a tax invoice: they go to whoever raises
 *  invoices, runs suppliers or keeps the books, and the customer's kind — it
 *  picks the receivable and the on-account release — is changed by the same
 *  people. `bank` fields are changed by whoever runs suppliers or the books,
 *  and only by a role the `Bank account details` field rule shows them to
 *  (`unlessHidden`): nobody replaces an account number they cannot read.
 *  `alone` is the grant that changes them on an existing supplier without
 *  editing the rest of it: the accountant's, who keeps the books but does not
 *  run suppliers. */
export const PARTNER_FIELD_ACCESS = {
  accounting: {
    fields: ['receivableAccountId', 'creditLimitHalalas', 'paymentTermId', 'payableAccountId', 'supplierPaymentTermId'],
    read: ['accounting:v'],
    write: ['accounting:c', 'accounting:e', 'accounting:a'],
  },
  registration: {
    fields: ['vatNumber', 'crNumber'],
    read: ['invoices:c', 'procurement:v', 'accounting:v'],
    write: ['invoices:c', 'procurement:c', 'procurement:e', 'accounting:c', 'accounting:e', 'accounting:a'],
  },
  customerKind: {
    fields: ['customerKind'],
    read: null,
    write: ['invoices:c', 'procurement:c', 'procurement:e', 'accounting:c', 'accounting:e', 'accounting:a'],
  },
  bank: {
    fields: ['bankName', 'iban'],
    read: null,
    unlessHidden: 'Bank account details',
    alone: ['accounting:e'],
    /* Not `procurement:c`: that would let the manager, who edits no supplier,
     * choose the account a new one is paid into. */
    write: ['procurement:e', 'accounting:c', 'accounting:e', 'accounting:a'],
  },
} as const satisfies Record<string, { fields: readonly string[]; read: readonly PartnerGrant[] | null; write: readonly PartnerGrant[]; unlessHidden?: string; alone?: readonly PartnerGrant[] }>
export type PartnerGrant = `${'accounting' | 'invoices' | 'procurement'}:${'v' | 'c' | 'e' | 'a'}`

/** Whether a body changes a partner's bank details and nothing else. */
export function changesOnlyBankFields(body: unknown): boolean {
  if (typeof body !== 'object' || body === null) return false
  const named = Object.keys(body).filter((key) => key !== '_version')
  return named.length > 0 && named.every((key) => (PARTNER_FIELD_ACCESS.bank.fields as readonly string[]).includes(key))
}

/** The partner fields a customer or supplier owns: on a partner mirroring one,
 *  they are edited on the customer or supplier and copied by the database. */
export const PARTNER_MIRRORED_FIELDS = ['name', 'phone', 'email'] as const
