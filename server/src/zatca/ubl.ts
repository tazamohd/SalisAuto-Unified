/** UBL 2.1 for ZATCA Phase 2 — the tax invoice (388), credit note (381) and
 *  debit note (383), each in its standard (B2B, cleared) or simplified (B2C,
 *  reported) profile.
 *
 *  ZATCA carries all three document kinds on the UBL `Invoice` root; the kind
 *  is `cbc:InvoiceTypeCode` and the profile is its `name` attribute
 *  (`0100000` standard, `0200000` simplified). The element order below is the
 *  XSD's sequence order — `tests/zatca-ubl.test.ts` validates every generated
 *  document against the vendored OASIS schemas in `./xsd`.
 *
 *  MONEY. Every figure is an integer count of halalas until the moment it is
 *  printed, and printing is integer arithmetic (`sar()`), never a float. The
 *  document's totals are the stored invoice header, to the halala — this
 *  module *derives the XML from* the aggregate's figures and refuses
 *  (`ZatcaTotalsError`) if they do not reconcile, rather than recomputing a
 *  second set of numbers that could drift from the ledger.
 *
 *  The one place UBL and this system round differently: UBL requires each
 *  line's `LineExtensionAmount` to be a 2-decimal amount and the document's
 *  line total to be their exact sum (BR-CO-10), while `computeInvoiceTotals`
 *  rounds the subtotal *once*, over the exact milli-halala sum (so 500
 *  fractional lines do not drift by 500 halalas). When the two differ — only
 *  possible with 3-decimal quantities — the difference is carried as a
 *  document-level allowance (or charge) named "Rounding adjustment", so the
 *  tax-exclusive amount, the VAT and the payable amount stay exactly the
 *  stored ones. See ZATCA_PHASE2_DESIGN.md §5.3; it is on the tax adviser's
 *  sign-off list. */
import { VAT_RATE_BPS, lineAmountHalalas, quantityToMilli } from '@salis/contract/rules'
import { el, type XElement } from './xml'

export const NS = {
  inv: 'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2',
  cac: 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2',
  cbc: 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2',
  ext: 'urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2',
  sig: 'urn:oasis:names:specification:ubl:schema:xsd:CommonSignatureComponents-2',
  sac: 'urn:oasis:names:specification:ubl:schema:xsd:SignatureAggregateComponents-2',
  sbc: 'urn:oasis:names:specification:ubl:schema:xsd:SignatureBasicComponents-2',
  ds: 'http://www.w3.org/2000/09/xmldsig#',
  xades: 'http://uri.etsi.org/01903/v1.3.2#',
} as const

export type ZatcaDocumentKind = 'invoice' | 'credit' | 'debit'
export type ZatcaProfile = 'standard' | 'simplified'

export const TYPE_CODE: Record<ZatcaDocumentKind, '388' | '381' | '383'> = {
  invoice: '388',
  credit: '381',
  debit: '383',
}
const PROFILE_NAME: Record<ZatcaProfile, string> = { standard: '0100000', simplified: '0200000' }

/** The PIH of the first document an EGS unit ever signs: base64 of the hex
 *  SHA-256 of the character "0", as the ZATCA XML implementation standard
 *  fixes it. */
export const INITIAL_PIH =
  'NWZlY2ViNjZmZmM4NmYzOGQ5NTI3ODZjNmQ2OTZjNzljMmRiYzIzOWRkNGU5MWI0NjcyOWQ3M2EyN2ZiNTdlOQ=='

export interface ZatcaAddress {
  street: string
  buildingNumber: string
  district: string
  city: string
  postalCode: string
  /** ISO 3166-1 alpha-2. The seller is always SA. */
  country?: string
  additionalNumber?: string | null
}

export interface ZatcaSeller {
  name: string
  vatNumber: string
  /** Commercial registration number — the seller's "other ID" (BT-29, CRN). */
  crNumber: string
  address: ZatcaAddress
}

export interface ZatcaBuyer {
  name: string | null
  vatNumber: string | null
  address: ZatcaAddress | null
}

export interface ZatcaLineInput {
  name: string
  /** Exact to three decimals, as `invoice_lines.qty`. */
  qty: number
  /** Net unit price in halalas. */
  unitPriceHalalas: number
}

/** The stored header the XML must reproduce exactly. */
export interface ZatcaHeader {
  subtotalHalalas: number
  discountHalalas: number
  taxHalalas: number
  totalHalalas: number
}

export interface ZatcaDocument {
  kind: ZatcaDocumentKind
  profile: ZatcaProfile
  /** The document number (BT-1): INV-2026-0143, CN-2026-0007 … */
  code: string
  /** The document UUID (KSA-1), fixed when the document is first signed. */
  uuid: string
  /** The tax point. Printed as the KSA local date and time (UTC+3, no DST). */
  issuedAt: Date
  /** The invoice counter value (KSA-16) — the EGS unit's position in its chain. */
  icv: number
  /** The previous invoice hash (KSA-13), base64. */
  pih: string
  seller: ZatcaSeller
  buyer: ZatcaBuyer
  lines: readonly ZatcaLineInput[]
  header: ZatcaHeader
  /** 381/383 only: the document corrected (BG-3) and why (KSA-10). */
  billingReference?: { code: string; issuedAt: Date | null } | null
  reason?: string | null
  /** UNTDID 4461. Defaults to 10 (in cash). */
  paymentMeansCode?: string
  /** VAT rate in basis points; the ZATCA standard rate unless told otherwise. */
  vatRateBps?: number
}

export class ZatcaTotalsError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ZatcaTotalsError'
  }
}

/* ------------------------------------------------------------- printing */

/** Integer halalas → "1234.56". Exact for every safe integer. */
export function sar(halalas: number): string {
  if (!Number.isSafeInteger(halalas)) throw new ZatcaTotalsError(`${halalas} is not an integer count of halalas`)
  const sign = halalas < 0 ? '-' : ''
  const abs = Math.abs(halalas)
  return `${sign}${Math.trunc(abs / 100)}.${String(abs % 100).padStart(2, '0')}`
}

/** A 3-decimal quantity → its shortest exact decimal text ("2", "0.7", "1.125"). */
export function quantityText(qty: number): string {
  const milli = quantityToMilli(qty)
  if (milli < 0) throw new ZatcaTotalsError('a line quantity cannot be negative')
  const whole = Math.trunc(milli / 1000)
  const frac = String(milli % 1000).padStart(3, '0').replace(/0+$/, '')
  return frac ? `${whole}.${frac}` : String(whole)
}

/** The rate as ZATCA prints it: "15.00". */
function percentText(bps: number): string {
  return `${Math.trunc(bps / 100)}.${String(bps % 100).padStart(2, '0')}`
}

function halfUpDiv(n: bigint, d: bigint): bigint {
  const neg = n < 0n
  const abs = neg ? -n : n
  const q = (abs + d / 2n) / d
  return neg ? -q : q
}

/** `amount × rate`, half-up at the halala. */
export function vatOn(halalas: number, bps: number): number {
  return Number(halfUpDiv(BigInt(halalas) * BigInt(bps), 10_000n))
}

const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000

/** The KSA civil date and time of an instant: "2026-09-26" and "11:30:05". */
export function ksaDateTime(at: Date): { date: string; time: string } {
  const local = new Date(at.getTime() + RIYADH_OFFSET_MS).toISOString()
  return { date: local.slice(0, 10), time: local.slice(11, 19) }
}

/* --------------------------------------------------------------- totals */

export interface ZatcaLineTotals {
  extensionHalalas: number
  taxHalalas: number
}

export interface ZatcaTotals {
  lines: ZatcaLineTotals[]
  lineExtensionHalalas: number
  /** Σ rounded lines − stored subtotal: > 0 an allowance, < 0 a charge. */
  roundingAdjustmentHalalas: number
  allowanceTotalHalalas: number
  chargeTotalHalalas: number
  taxExclusiveHalalas: number
  taxHalalas: number
  taxInclusiveHalalas: number
  payableHalalas: number
  /** Advisory differences the tax adviser should see; never a silent change. */
  warnings: string[]
}

/** The UBL monetary totals for `doc`, reconciled to its stored header. */
export function ublTotals(doc: Pick<ZatcaDocument, 'lines' | 'header' | 'vatRateBps'>): ZatcaTotals {
  const bps = doc.vatRateBps ?? VAT_RATE_BPS
  const { subtotalHalalas, discountHalalas, taxHalalas, totalHalalas } = doc.header
  for (const [key, value] of Object.entries(doc.header)) {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new ZatcaTotalsError(`header ${key} must be a non-negative integer count of halalas`)
    }
  }
  if (doc.lines.length === 0) throw new ZatcaTotalsError('a ZATCA document needs at least one line')
  if (discountHalalas > subtotalHalalas) throw new ZatcaTotalsError('the discount exceeds the subtotal')

  const net = subtotalHalalas - discountHalalas
  if (net + taxHalalas !== totalHalalas) {
    throw new ZatcaTotalsError(
      `the stored header does not reconcile: ${subtotalHalalas} − ${discountHalalas} + ${taxHalalas} ≠ ${totalHalalas}`,
    )
  }

  const lines = doc.lines.map((line) => {
    const extensionHalalas = lineAmountHalalas({ qty: line.qty, unitPriceHalalas: line.unitPriceHalalas })
    return { extensionHalalas, taxHalalas: vatOn(extensionHalalas, bps) }
  })
  const lineExtensionHalalas = lines.reduce((sum, line) => sum + line.extensionHalalas, 0)

  /* The stored subtotal is the exact line sum rounded once; each UBL line is
   * rounded on its own. Their difference is bounded by half a halala per
   * line; anything larger means the lines are not this header's lines. */
  const adjustment = lineExtensionHalalas - subtotalHalalas
  if (Math.abs(adjustment) * 2 > doc.lines.length) {
    throw new ZatcaTotalsError(
      `the lines come to ${lineExtensionHalalas} halalas but the stored subtotal is ${subtotalHalalas}; they are not the same document`,
    )
  }

  const allowanceTotalHalalas = discountHalalas + Math.max(adjustment, 0)
  const chargeTotalHalalas = Math.max(-adjustment, 0)
  const taxExclusiveHalalas = lineExtensionHalalas - allowanceTotalHalalas + chargeTotalHalalas

  const warnings: string[] = []
  const expectedTax = vatOn(taxExclusiveHalalas, bps)
  if (expectedTax !== taxHalalas) {
    /* A credit note reverses a proportional share of the invoice's own VAT
     * (`creditedTotals`), which can sit one halala from `taxable × rate`.
     * The stored figure is the ledger's and is printed as is. */
    warnings.push(
      `VAT ${sar(taxHalalas)} is the stored (ledger) amount; ${sar(taxExclusiveHalalas)} × ${percentText(bps)}% rounds to ${sar(expectedTax)}.`,
    )
  }
  if (adjustment !== 0) {
    warnings.push(
      `Line amounts rounded individually come to ${sar(lineExtensionHalalas)}; the subtotal rounded once is ${sar(subtotalHalalas)}. A rounding ${adjustment > 0 ? 'allowance' : 'charge'} of ${sar(Math.abs(adjustment))} reconciles them.`,
    )
  }

  return {
    lines,
    lineExtensionHalalas,
    roundingAdjustmentHalalas: adjustment,
    allowanceTotalHalalas,
    chargeTotalHalalas,
    taxExclusiveHalalas,
    taxHalalas,
    taxInclusiveHalalas: taxExclusiveHalalas + taxHalalas,
    payableHalalas: taxExclusiveHalalas + taxHalalas,
    warnings,
  }
}

/* --------------------------------------------------------------- the tree */

const cbc = (name: string, attrs: Record<string, string> | null, text: string | number): XElement =>
  el(`cbc:${name}`, attrs, String(text))
const amount = (name: string, halalas: number): XElement => cbc(name, { currencyID: 'SAR' }, sar(halalas))

function vatScheme(): XElement {
  return el('cac:TaxScheme', null, cbc('ID', null, 'VAT'))
}

function taxCategory(tag: 'TaxCategory' | 'ClassifiedTaxCategory', bps: number): XElement {
  return el(`cac:${tag}`, null, cbc('ID', null, 'S'), cbc('Percent', null, percentText(bps)), vatScheme())
}

function postalAddress(address: ZatcaAddress): XElement {
  return el(
    'cac:PostalAddress',
    null,
    cbc('StreetName', null, address.street),
    address.additionalNumber ? cbc('AdditionalStreetName', null, address.additionalNumber) : null,
    cbc('BuildingNumber', null, address.buildingNumber),
    cbc('CitySubdivisionName', null, address.district),
    cbc('CityName', null, address.city),
    cbc('PostalZone', null, address.postalCode),
    el('cac:Country', null, cbc('IdentificationCode', null, address.country ?? 'SA')),
  )
}

function sellerParty(seller: ZatcaSeller): XElement {
  return el(
    'cac:AccountingSupplierParty',
    null,
    el(
      'cac:Party',
      null,
      el('cac:PartyIdentification', null, cbc('ID', { schemeID: 'CRN' }, seller.crNumber)),
      postalAddress(seller.address),
      el('cac:PartyTaxScheme', null, cbc('CompanyID', null, seller.vatNumber), vatScheme()),
      el('cac:PartyLegalEntity', null, cbc('RegistrationName', null, seller.name)),
    ),
  )
}

function buyerParty(buyer: ZatcaBuyer): XElement {
  return el(
    'cac:AccountingCustomerParty',
    null,
    el(
      'cac:Party',
      null,
      buyer.address ? postalAddress(buyer.address) : null,
      buyer.vatNumber
        ? el('cac:PartyTaxScheme', null, cbc('CompanyID', null, buyer.vatNumber), vatScheme())
        : null,
      buyer.name ? el('cac:PartyLegalEntity', null, cbc('RegistrationName', null, buyer.name)) : null,
    ),
  )
}

function documentReference(id: string, value: { uuid?: string; binary?: string }): XElement {
  return el(
    'cac:AdditionalDocumentReference',
    null,
    cbc('ID', null, id),
    value.uuid !== undefined ? cbc('UUID', null, value.uuid) : null,
    value.binary !== undefined
      ? el(
          'cac:Attachment',
          null,
          el('cbc:EmbeddedDocumentBinaryObject', { mimeCode: 'text/plain' }, value.binary),
        )
      : null,
  )
}

function allowanceCharge(charge: boolean, reason: string, halalas: number, bps: number): XElement {
  return el(
    'cac:AllowanceCharge',
    null,
    cbc('ChargeIndicator', null, charge ? 'true' : 'false'),
    cbc('AllowanceChargeReason', null, reason),
    amount('Amount', halalas),
    taxCategory('TaxCategory', bps),
  )
}

export interface BuildOptions {
  /** The `ext:UBLExtensions` element carrying the XAdES signature. */
  extensions?: XElement | null
  /** Base64 TLV for the QR reference (KSA-14). */
  qr?: string | null
  /** Emit the `cac:Signature` placeholder (signed documents only). */
  signed?: boolean
}

/** The document as an element tree. Unsigned (no options) it is exactly the
 *  node-set the invoice hash is computed over. */
export function buildInvoiceTree(doc: ZatcaDocument, options: BuildOptions = {}): XElement {
  const bps = doc.vatRateBps ?? VAT_RATE_BPS
  const totals = ublTotals(doc)
  const { date, time } = ksaDateTime(doc.issuedAt)

  if (doc.kind !== 'invoice') {
    if (!doc.billingReference?.code) {
      throw new ZatcaTotalsError(`a ${TYPE_CODE[doc.kind]} document must reference the invoice it corrects (BG-3)`)
    }
    if (!doc.reason?.trim()) {
      throw new ZatcaTotalsError(`a ${TYPE_CODE[doc.kind]} document must state its reason (KSA-10)`)
    }
  }
  if (doc.profile === 'standard') {
    if (!doc.buyer.vatNumber) throw new ZatcaTotalsError('a standard (B2B) document needs the buyer VAT number')
    if (!doc.buyer.address) throw new ZatcaTotalsError('a standard (B2B) document needs the buyer address')
    if (!doc.buyer.name) throw new ZatcaTotalsError('a standard (B2B) document needs the buyer name')
  }

  const hasBuyer = doc.buyer.name || doc.buyer.vatNumber || doc.buyer.address
  const paymentMeans =
    doc.kind === 'invoice' && !doc.paymentMeansCode
      ? null
      : el(
          'cac:PaymentMeans',
          null,
          cbc('PaymentMeansCode', null, doc.paymentMeansCode ?? '10'),
          doc.kind !== 'invoice' ? cbc('InstructionNote', null, (doc.reason ?? '').trim()) : null,
        )

  return el(
    'Invoice',
    {
      xmlns: NS.inv,
      'xmlns:cac': NS.cac,
      'xmlns:cbc': NS.cbc,
      'xmlns:ext': NS.ext,
    },
    options.extensions ?? null,
    cbc('ProfileID', null, 'reporting:1.0'),
    cbc('ID', null, doc.code),
    cbc('UUID', null, doc.uuid),
    cbc('IssueDate', null, date),
    cbc('IssueTime', null, time),
    cbc('InvoiceTypeCode', { name: PROFILE_NAME[doc.profile] }, TYPE_CODE[doc.kind]),
    cbc('DocumentCurrencyCode', null, 'SAR'),
    cbc('TaxCurrencyCode', null, 'SAR'),
    doc.billingReference
      ? el(
          'cac:BillingReference',
          null,
          el('cac:InvoiceDocumentReference', null, cbc('ID', null, doc.billingReference.code)),
        )
      : null,
    documentReference('ICV', { uuid: String(doc.icv) }),
    documentReference('PIH', { binary: doc.pih }),
    options.qr ? documentReference('QR', { binary: options.qr }) : null,
    options.signed
      ? el(
          'cac:Signature',
          null,
          cbc('ID', null, 'urn:oasis:names:specification:ubl:signature:Invoice'),
          cbc('SignatureMethod', null, 'urn:oasis:names:specification:ubl:dsig:enveloped:xades'),
        )
      : null,
    sellerParty(doc.seller),
    /* Mandatory in the UBL schema even when a simplified document names no
     * buyer: then it is present and empty. */
    hasBuyer ? buyerParty(doc.buyer) : el('cac:AccountingCustomerParty'),
    /* KSA-5, the supply date, is required on a standard tax invoice. This
     * system records no separate supply date, so it is the tax point — on
     * the tax adviser's list (design §5.4). */
    doc.profile === 'standard' && doc.kind === 'invoice'
      ? el('cac:Delivery', null, cbc('ActualDeliveryDate', null, date))
      : null,
    paymentMeans,
    doc.header.discountHalalas > 0 ? allowanceCharge(false, 'discount', doc.header.discountHalalas, bps) : null,
    totals.roundingAdjustmentHalalas > 0
      ? allowanceCharge(false, 'Rounding adjustment', totals.roundingAdjustmentHalalas, bps)
      : null,
    totals.roundingAdjustmentHalalas < 0
      ? allowanceCharge(true, 'Rounding adjustment', -totals.roundingAdjustmentHalalas, bps)
      : null,
    /* Two TaxTotals, as ZATCA's samples carry them: the tax-currency total on
     * its own, then the document-currency total with its breakdown. */
    el('cac:TaxTotal', null, amount('TaxAmount', totals.taxHalalas)),
    el(
      'cac:TaxTotal',
      null,
      amount('TaxAmount', totals.taxHalalas),
      el(
        'cac:TaxSubtotal',
        null,
        amount('TaxableAmount', totals.taxExclusiveHalalas),
        amount('TaxAmount', totals.taxHalalas),
        taxCategory('TaxCategory', bps),
      ),
    ),
    el(
      'cac:LegalMonetaryTotal',
      null,
      amount('LineExtensionAmount', totals.lineExtensionHalalas),
      amount('TaxExclusiveAmount', totals.taxExclusiveHalalas),
      amount('TaxInclusiveAmount', totals.taxInclusiveHalalas),
      amount('AllowanceTotalAmount', totals.allowanceTotalHalalas),
      totals.chargeTotalHalalas > 0 ? amount('ChargeTotalAmount', totals.chargeTotalHalalas) : null,
      amount('PrepaidAmount', 0),
      amount('PayableAmount', totals.payableHalalas),
    ),
    doc.lines.map((line, index) => {
      const lt = totals.lines[index] as ZatcaLineTotals
      return el(
        'cac:InvoiceLine',
        null,
        cbc('ID', null, index + 1),
        cbc('InvoicedQuantity', { unitCode: 'PCE' }, quantityText(line.qty)),
        amount('LineExtensionAmount', lt.extensionHalalas),
        el(
          'cac:TaxTotal',
          null,
          amount('TaxAmount', lt.taxHalalas),
          amount('RoundingAmount', lt.extensionHalalas + lt.taxHalalas),
        ),
        el('cac:Item', null, cbc('Name', null, line.name), taxCategory('ClassifiedTaxCategory', bps)),
        el('cac:Price', null, amount('PriceAmount', line.unitPriceHalalas)),
      )
    }),
  )
}
