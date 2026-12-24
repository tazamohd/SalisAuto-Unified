/** Input VAT on a supplier bill, before anyone types it (RAC9).
 *
 *  A supplier bill is the supplier's own tax invoice, so its VAT is whatever
 *  that document charges. But the form opened with the VAT field empty, and
 *  an empty field is recorded as zero — so input VAT was understated on every
 *  bill somebody did not stop to fill in, and the VAT return under-claimed
 *  with it.
 *
 *  So the form offers the figure the document will almost certainly carry,
 *  and never insists on it:
 *
 *   - A bill for a whole purchase order carries the order's own VAT. The
 *     order's VAT was summed from its lines, mixed rates included, so it is
 *     the better estimate of what the supplier will charge — carried exactly,
 *     never recomputed at the standard rate.
 *   - Otherwise, a bill whose supplier has a VAT number carries the standard
 *     rate, 15% of the net.
 *   - Otherwise nothing is offered: input tax is claimable only against a
 *     valid tax invoice, which carries the supplier's VAT number, so a
 *     default here would be a claim with nothing behind it. The form warns
 *     that the VAT is zero instead.
 *
 *  Either figure is a starting point the user confirms against the tax
 *  invoice in hand. Whatever they type wins, and the API contract is
 *  unchanged: the money is still the caller's explicit figure, and the server
 *  still recomputes gross = net + VAT. */
import { VAT_RATE_BPS } from '@/screens/finance/money'

/** A VAT registration number as the contract's `vatNumber` primitive accepts
 *  it: `3`, thirteen digits, `3`. */
export const VAT_NUMBER = /^3\d{13}3$/

export function isVatNumber(value: string | null | undefined): value is string {
  return typeof value === 'string' && VAT_NUMBER.test(value.trim())
}

/** The standard rate on a net amount, rounded once, half-up, to the halala —
 *  the same figure the contract's `computeInvoiceTotals` reaches with BigInt
 *  (`net × 1500 / 10000`, half-up), in integer arithmetic of its own so no
 *  float touches it: `floor((net × 1500 + 5000) / 10000)`, whose numerator is
 *  an exact integer for any net a bill can carry.
 *
 *  A net that is not a whole, positive number of halalas is not a bill
 *  amount, and gets nothing. */
export function standardVatHalalas(netHalalas: number): number {
  if (!Number.isInteger(netHalalas) || netHalalas <= 0) return 0
  return Math.floor((netHalalas * VAT_RATE_BPS + 5000) / 10000)
}

/** The order's own figures, as `GET /procurement/purchase-orders` serves
 *  them: its net and the VAT summed from its lines. */
export interface OrderVatFigures {
  subtotalHalalas: number
  taxHalalas: number
}

export type BillVatBasis = 'purchase order' | 'standard rate' | 'none'

export interface BillVatInput {
  /** The bill's net as typed, in halalas; anything that is not a positive
   *  whole number of halalas offers nothing. */
  netHalalas: number
  /** The supplier's VAT number as typed on the bill, if any. */
  vatNumber: string | null
  /** The linked purchase order, if any. */
  order: OrderVatFigures | null
}

export interface BillVatDefault {
  halalas: number
  /** Where the figure came from, so the form can say so beside it. */
  basis: BillVatBasis
}

const NONE: BillVatDefault = { halalas: 0, basis: 'none' }

/** The input VAT to offer on a bill before it is typed. */
export function defaultInputVat({ netHalalas, vatNumber, order }: BillVatInput): BillVatDefault {
  if (!Number.isInteger(netHalalas) || netHalalas <= 0) return NONE

  if (order && order.subtotalHalalas > 0) {
    /* A bill for the whole order carries the order's VAT, exactly — zero
     * included, when the order's lines carried none. */
    if (order.subtotalHalalas === netHalalas) {
      return { halalas: order.taxHalalas, basis: 'purchase order' }
    }
    /* A bill for part of an order that carries no VAT carries none either:
     * the supply is the same supply. Which lines a partial bill covers is
     * otherwise not something this can know, so an order that does carry VAT
     * offers the standard rate below rather than a share of the order's. */
    if (order.taxHalalas === 0) return NONE
  }

  if (isVatNumber(vatNumber)) {
    return { halalas: standardVatHalalas(netHalalas), basis: 'standard rate' }
  }

  return NONE
}

export type BillVatWarning = 'no vat number' | 'vat is zero' | null

/** What to warn about on a bill whose VAT is zero. A bill with a net and no
 *  VAT claims nothing back; that is right for an exempt supply and wrong for
 *  most, so it is said out loud. A missing VAT number is the likelier cause
 *  and gets its own words. Nothing is warned about before there is a net to
 *  tax, or once the bill carries VAT. */
export function zeroVatWarning(input: BillVatInput & { vatHalalas: number }): BillVatWarning {
  if (!Number.isInteger(input.netHalalas) || input.netHalalas <= 0) return null
  if (input.vatHalalas > 0) return null
  return isVatNumber(input.vatNumber) ? 'vat is zero' : 'no vat number'
}

/** A whole number of halalas as the form shows money: two decimals, no
 *  thousands separator, so it parses back to the same halalas. */
export function halalasToInput(halalas: number): string {
  return Number.isInteger(halalas) && halalas > 0 ? (halalas / 100).toFixed(2) : ''
}
