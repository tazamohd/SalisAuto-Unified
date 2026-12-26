/** RAC9 — the input VAT a supplier bill is offered before anyone types it,
 *  and the warning when it is zero.
 *
 *  `app/src/screens/accounting/supplier-bill-vat.ts` is pure; this pins every
 *  figure. The standard-rate default is checked against the contract's own
 *  VAT (`computeInvoiceTotals`, BigInt), which is what the server charges on
 *  a sale invoice, so the two cannot drift. */
import { describe, expect, it } from 'vitest'
import { computeInvoiceTotals } from '../../../packages/contract/src/rules/money'
import {
  defaultInputVat,
  halalasToInput,
  isVatNumber,
  standardVatHalalas,
  zeroVatWarning,
} from '@/screens/accounting/supplier-bill-vat'
import { toHalalas } from '@/screens/finance/money'

const VAT = '300000000000003'

describe('standardVatHalalas — 15% of the net, to the halala', () => {
  it.each([
    [100_000, 15_000], // SAR 1,000.00 → SAR 150.00
    [33_333, 5_000], // SAR 333.33 × 15% = 49.9995 → SAR 50.00
    [1_000, 150], // SAR 10.00 → SAR 1.50
    [100, 15], // SAR 1.00 → SAR 0.15
    [334, 50], // SAR 3.34 × 15% = 0.501 → SAR 0.50
    [10, 2], // SAR 0.10 × 15% = 1.5 halalas: the half rounds up
    [4, 1], // 0.6 of a halala rounds up
    [3, 0], // 0.45 of a halala rounds down
    [1, 0],
    [0, 0],
  ])('%i halalas of net → %i of VAT', (net, vat) => {
    expect(standardVatHalalas(net)).toBe(vat)
  })

  it('is the contract’s exact VAT on every net up to SAR 5,000.00', () => {
    for (let net = 1; net <= 500_000; net += 1) {
      expect(standardVatHalalas(net)).toBe(computeInvoiceTotals([{ qty: 1, unitPriceHalalas: net }]).taxHalalas)
    }
  })

  it('and on nets past where a float would drift', () => {
    for (const net of [99_999_999, 123_456_789_012, 999_999_999_999_999]) {
      expect(standardVatHalalas(net)).toBe(computeInvoiceTotals([{ qty: 1, unitPriceHalalas: net }]).taxHalalas)
    }
    // SAR 999,999.99 × 15% = 14,999,999.85 halalas, which rounds up once.
    expect(standardVatHalalas(99_999_999)).toBe(15_000_000)
  })

  it('offers nothing for what is not a bill amount', () => {
    for (const net of [0, -100_000, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(standardVatHalalas(net)).toBe(0)
    }
  })
})

describe('isVatNumber', () => {
  it.each([VAT, `  ${VAT}  `, '399999999999993'])('accepts %s', (value) => {
    expect(isVatNumber(value)).toBe(true)
  })

  it.each(['', '30000000000000', '3000000000000033', '200000000000003', '300000000000004', '3 0000000000003', null, undefined])(
    'refuses %s',
    (value) => {
      expect(isVatNumber(value as string | null | undefined)).toBe(false)
    },
  )
})

describe('defaultInputVat — carried from the order, else the standard rate, else nothing', () => {
  /* Mixed rates on one order: SAR 2,000.00 of net and SAR 100.00 of VAT, an
   * effective 5%. The standard rate on that net would be SAR 300.00. */
  const MIXED = { subtotalHalalas: 200_000, taxHalalas: 10_000 }
  const WHOLE = { netHalalas: 200_000, vatNumber: VAT, order: MIXED }

  it('a bill for the whole order carries the order’s own VAT, exactly — not the standard rate', () => {
    expect(defaultInputVat(WHOLE)).toEqual({ halalas: 10_000, basis: 'purchase order' })
  })

  it('and does so without a VAT number typed: the order’s VAT is the order’s', () => {
    expect(defaultInputVat({ ...WHOLE, vatNumber: null })).toEqual({ halalas: 10_000, basis: 'purchase order' })
  })

  it('a bill for part of the order is offered the standard rate, never a share of the order’s VAT', () => {
    expect(defaultInputVat({ ...WHOLE, netHalalas: 50_000 })).toEqual({ halalas: 7_500, basis: 'standard rate' })
  })

  it('an order that carries no VAT offers none, whole or in part', () => {
    const exempt = { subtotalHalalas: 200_000, taxHalalas: 0 }
    expect(defaultInputVat({ ...WHOLE, order: exempt })).toEqual({ halalas: 0, basis: 'purchase order' })
    expect(defaultInputVat({ ...WHOLE, order: exempt, netHalalas: 50_000 })).toEqual({ halalas: 0, basis: 'none' })
  })

  it('the standard rate when the supplier has a VAT number and no order is linked', () => {
    expect(defaultInputVat({ netHalalas: 100_000, vatNumber: VAT, order: null })).toEqual({
      halalas: 15_000,
      basis: 'standard rate',
    })
  })

  it('nothing without a VAT number: input tax is claimable only on a valid tax invoice', () => {
    expect(defaultInputVat({ netHalalas: 100_000, vatNumber: null, order: null })).toEqual({ halalas: 0, basis: 'none' })
    expect(defaultInputVat({ netHalalas: 100_000, vatNumber: 'not a number', order: null })).toEqual({ halalas: 0, basis: 'none' })
  })

  it('nothing for what is not a bill amount, whatever else is known', () => {
    for (const netHalalas of [0, -100_000, 1.5, Number.NaN]) {
      expect(defaultInputVat({ ...WHOLE, netHalalas })).toEqual({ halalas: 0, basis: 'none' })
    }
  })

  it('every offered figure is whole halalas the bill can carry', () => {
    const { halalas } = defaultInputVat({ netHalalas: 33_333, vatNumber: VAT, order: null })
    expect(Number.isSafeInteger(halalas)).toBe(true)
    expect(halalas).toBe(5_000)
  })
})

describe('zeroVatWarning — what to warn about when the VAT is zero', () => {
  const zero = { netHalalas: 100_000, vatNumber: VAT, order: null, vatHalalas: 0 }

  it('nothing before there is a net to tax', () => {
    expect(zeroVatWarning({ ...zero, netHalalas: 0 })).toBeNull()
    expect(zeroVatWarning({ ...zero, netHalalas: Number.NaN })).toBeNull()
  })

  it('nothing once the bill carries VAT', () => {
    expect(zeroVatWarning({ ...zero, vatHalalas: 1 })).toBeNull()
  })

  it('the likelier cause first: no VAT number on the bill', () => {
    expect(zeroVatWarning({ ...zero, vatNumber: null })).toBe('no vat number')
    expect(zeroVatWarning({ ...zero, vatNumber: '300' })).toBe('no vat number')
  })

  it('a plain zero when the number is there', () => {
    expect(zeroVatWarning(zero)).toBe('vat is zero')
  })
})

describe('halalasToInput — what the form shows is what it records', () => {
  it.each([
    [1_500, '15.00'],
    [1, '0.01'],
    [4_999, '49.99'],
    [123_456_789, '1234567.89'],
  ])('%i halalas → %s', (halalas, text) => {
    expect(halalasToInput(halalas)).toBe(text)
    expect(toHalalas(text)).toBe(halalas)
  })

  it('an empty field, never a zero, when there is no figure to offer', () => {
    expect(halalasToInput(0)).toBe('')
    expect(halalasToInput(-1)).toBe('')
    expect(halalasToInput(1.5)).toBe('')
  })
})
