import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import type { BuyerAddress, InvoiceBuyerDefault } from '@contract'
import { isVatNumber, normalizeVatNumber } from '@contract/primitives'
import { invoiceBuyerDefaultApi } from '@/data/repository'
import { useSession } from '@/providers/SessionProvider'

/** The buyer on an invoice: a VAT number, which makes it a standard one, and
 *  the national address that such an invoice needs before ZATCA mode lets it be
 *  issued (ZATCA-2). Shared by the new-invoice form and a draft's own page. */

const ADDRESS_KEYS = [
  'buyerStreet', 'buyerBuildingNumber', 'buyerDistrict', 'buyerCity', 'buyerPostalCode', 'buyerAdditionalNumber',
] as const
const BUYER_KEYS = ['buyerVatNumber', ...ADDRESS_KEYS] as const
type BuyerKey = (typeof BUYER_KEYS)[number]

export type BuyerText = Record<BuyerKey, string>
/** As a form holds it: null until the person types in that field. */
export type BuyerDraft = Record<BuyerKey, string | null>

export const UNTYPED_BUYER: BuyerDraft = {
  buyerVatNumber: null,
  buyerStreet: null,
  buyerBuildingNumber: null,
  buyerDistrict: null,
  buyerCity: null,
  buyerPostalCode: null,
  buyerAdditionalNumber: null,
}

const field = z.string().nullable()
export const buyerShape = {
  buyerVatNumber: field,
  buyerStreet: field,
  buyerBuildingNumber: field,
  buyerDistrict: field,
  buyerCity: field,
  buyerPostalCode: field,
  buyerAdditionalNumber: field,
}

type AddressParts = { [K in keyof BuyerAddress]?: BuyerAddress[K] | null }

/** The field texts for a buyer on record. */
export function buyerText(vatNumber: string | null | undefined, address: AddressParts | null | undefined): BuyerText {
  return {
    buyerVatNumber: vatNumber ?? '',
    buyerStreet: address?.street ?? '',
    buyerBuildingNumber: address?.buildingNumber ?? '',
    buyerDistrict: address?.district ?? '',
    buyerCity: address?.city ?? '',
    buyerPostalCode: address?.postalCode ?? '',
    buyerAdditionalNumber: address?.additionalNumber ?? '',
  }
}

/** What the fields show: what was typed, else what is on record. */
export function shownBuyer(draft: BuyerDraft, onRecord: BuyerText): BuyerText {
  return Object.fromEntries(BUYER_KEYS.map((key) => [key, draft[key] ?? onRecord[key]])) as BuyerText
}

const REQUIRED: readonly [BuyerKey, RegExp, string][] = [
  ['buyerStreet', /\S/, 'Enter the street.'],
  ['buyerBuildingNumber', /^\d{4}$/, 'A building number is 4 digits.'],
  ['buyerDistrict', /\S/, 'Enter the district.'],
  ['buyerCity', /\S/, 'Enter the city.'],
  ['buyerPostalCode', /^\d{5}$/, 'A postal code is 5 digits.'],
]

/** What is wrong with the buyer as shown. An address may be left out, but not
 *  half filled: the server takes a whole one or none. */
export function buyerProblems(shown: BuyerText): Partial<Record<BuyerKey, string>> {
  const vat = shown.buyerVatNumber.trim()
  if (!vat) return {}
  const problems: Partial<Record<BuyerKey, string>> = {}
  if (!isVatNumber(vat)) problems.buyerVatNumber = 'A Saudi VAT number is 15 digits, starting and ending with 3.'
  if (ADDRESS_KEYS.some((key) => shown[key].trim())) {
    for (const [key, pattern, message] of REQUIRED) {
      if (!pattern.test(shown[key].trim())) problems[key] = message
    }
    const extra = shown.buyerAdditionalNumber.trim()
    if (extra && !/^\d{4}$/.test(extra)) problems.buyerAdditionalNumber = 'An additional number is 4 digits.'
  }
  return problems
}

/** The buyer as the API takes it. No VAT number means an invoice to an
 *  individual, which carries neither. */
export function buyerInput(shown: BuyerText): { buyerVatNumber: string | null; buyerAddress: BuyerAddress | null } {
  const vat = normalizeVatNumber(shown.buyerVatNumber)
  if (!vat) return { buyerVatNumber: null, buyerAddress: null }
  const whole = REQUIRED.every(([key, pattern]) => pattern.test(shown[key].trim()))
  const additional = shown.buyerAdditionalNumber.trim()
  return {
    buyerVatNumber: vat,
    buyerAddress: whole
      ? {
          street: shown.buyerStreet.trim(),
          buildingNumber: shown.buyerBuildingNumber.trim(),
          district: shown.buyerDistrict.trim(),
          city: shown.buyerCity.trim(),
          postalCode: shown.buyerPostalCode.trim(),
          country: 'SA',
          ...(additional ? { additionalNumber: additional } : {}),
        }
      : null,
  }
}

/** The schema's half of the new-invoice form. Fields nobody touched are the
 *  customer's record, complete or not, and never hold the draft back. */
export function checkDraftBuyer(draft: BuyerDraft, onRecord: BuyerText, ctx: z.RefinementCtx): void {
  const problems = buyerProblems(shownBuyer(draft, onRecord))
  const addressTyped = ADDRESS_KEYS.some((key) => draft[key] !== null)
  for (const [key, message] of Object.entries(problems)) {
    const typed = key === 'buyerVatNumber' ? draft.buyerVatNumber !== null : addressTyped
    if (typed) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message })
  }
}

/** What the new-invoice form sends: nothing while nobody typed, so the server
 *  fills both from the customer; otherwise the buyer exactly as shown. */
export function draftBuyerInput(draft: BuyerDraft, onRecord: BuyerText): Partial<ReturnType<typeof buyerInput>> {
  return BUYER_KEYS.every((key) => draft[key] === null) ? {} : buyerInput(shownBuyer(draft, onRecord))
}

/** The VAT number and address on the customer's partner record. */
export function useCustomerBuyer(customerId: string | null | undefined): { onRecord: BuyerText; failed: boolean } {
  const { can } = useSession()
  const query = useQuery<InvoiceBuyerDefault>({
    queryKey: ['invoice-default-buyer', customerId ?? null],
    queryFn: () => invoiceBuyerDefaultApi!.read(customerId!),
    enabled: Boolean(invoiceBuyerDefaultApi && customerId) && can('invoices', 'c'),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    networkMode: 'always',
  })
  const onRecord = useMemo(() => buyerText(query.data?.buyerVatNumber, query.data), [query.data])
  return { onRecord, failed: query.isError && !query.data }
}

/** The buyer of the Create Invoice draft: it follows the customer the draft
 *  would be saved with, field by field, until the person types.
 *
 *  Choosing another customer drops what was typed for the last one, so one
 *  company's VAT number never stays on another's invoice. `onRecordRef`
 *  receives the record as last rendered, for the form's schema to read. */
export function useDraftBuyer(
  form: { values: BuyerDraft; setValue: (name: BuyerKey, value: null) => void },
  onRecordRef: MutableRefObject<BuyerText>,
  customerId: string | undefined,
) {
  const { onRecord, failed } = useCustomerBuyer(customerId)
  onRecordRef.current = onRecord

  const lastCustomer = useRef(customerId)
  const { setValue } = form
  useEffect(() => {
    if (!customerId || customerId === lastCustomer.current) return
    if (lastCustomer.current) for (const key of BUYER_KEYS) setValue(key, null)
    lastCustomer.current = customerId
  }, [customerId, setValue])

  return { shown: shownBuyer(form.values, onRecord), failed }
}
