import { describe, expect, it } from 'vitest'
import {
  ZATCA_TEST_CR_NUMBERS,
  ZATCA_TEST_VAT_NUMBERS,
  zatcaBlockingSellerProblems,
  zatcaCsrRequest,
  zatcaSellerProblems,
} from '../src/entities/zatca-admin'

describe('zatcaSellerProblems — the seller identity a CSR certifies', () => {
  it('accepts a well-formed VAT and CR that are not published samples', () => {
    expect(zatcaSellerProblems({ vatNumber: '310122393500003', crNumber: '1010203040' })).toEqual([])
  })

  it('names what is missing', () => {
    expect(zatcaSellerProblems({ vatNumber: null, crNumber: null })).toEqual(['vat_missing', 'cr_missing'])
  })

  it('names what is malformed', () => {
    expect(zatcaSellerProblems({ vatNumber: '123', crNumber: '12' })).toEqual(['vat_invalid', 'cr_invalid'])
  })

  it('flags every published sample and demo VAT number', () => {
    for (const vat of ZATCA_TEST_VAT_NUMBERS) {
      expect(zatcaSellerProblems({ vatNumber: vat, crNumber: '1010203040' })).toEqual(['vat_test_number'])
    }
  })

  it('flags the placeholder CR number, and only that one', () => {
    expect(ZATCA_TEST_CR_NUMBERS).toEqual(['0000000000'])
    expect(zatcaSellerProblems({ vatNumber: '310122393500003', crNumber: '0000000000' })).toEqual(['cr_test_number'])
    expect(zatcaSellerProblems({ vatNumber: '310122393500003', crNumber: '0000000001' })).toEqual([])
  })

  it('names both stand-ins when both are on record', () => {
    expect(zatcaSellerProblems({ vatNumber: '300000000000003', crNumber: '0000000000' })).toEqual([
      'vat_test_number',
      'cr_test_number',
    ])
  })
})

describe('zatcaBlockingSellerProblems — where a stand-in is tolerated', () => {
  it('tolerates stand-ins only against the mock and the developer sandbox', () => {
    const standIns = ['vat_test_number', 'cr_test_number'] as const
    for (const mode of ['mock', 'sandbox'] as const) expect(zatcaBlockingSellerProblems(standIns, mode)).toEqual([])
    for (const mode of ['simulation', 'production', 'off'] as const) {
      expect(zatcaBlockingSellerProblems(standIns, mode)).toEqual([...standIns])
    }
  })

  it('tolerates a missing or malformed number nowhere', () => {
    const real = ['vat_missing', 'vat_invalid', 'cr_missing', 'cr_invalid'] as const
    for (const mode of ['mock', 'sandbox', 'simulation', 'production'] as const) {
      expect(zatcaBlockingSellerProblems(real, mode)).toEqual([...real])
    }
  })
})

describe('zatcaCsrRequest', () => {
  const base = {
    commonName: 'EGS-1',
    organizationalUnit: 'Riyadh Main',
    egsSerialNumber: '1-SalisAuto|2-Server|3-0001',
    location: 'Riyadh',
    seller: {
      address: { street: 'King Fahd Road', buildingNumber: '1234', district: 'Olaya', city: 'Riyadh', postalCode: '12345' },
    },
  }

  it('needs no VAT, CR or name: those come from the organization', () => {
    const parsed = zatcaCsrRequest.parse(base)
    expect(parsed.industry).toBe('Automotive')
    expect(parsed.invoiceType).toBe('1100')
    expect(parsed.seller.vatNumber).toBeUndefined()
  })

  it('still checks the EGS serial and the national address', () => {
    expect(zatcaCsrRequest.safeParse({ ...base, egsSerialNumber: 'x' }).success).toBe(false)
    expect(
      zatcaCsrRequest.safeParse({ ...base, seller: { address: { ...base.seller.address, postalCode: '1' } } }).success,
    ).toBe(false)
  })
})
