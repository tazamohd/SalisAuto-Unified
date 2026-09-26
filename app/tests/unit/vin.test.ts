import { describe, expect, it } from 'vitest'
import { checkVin, normalizeVin, vinAcceptable, vinCheckDigit } from '@/lib/vin'

/** The VIN check digit (`lib/vin.ts`), which is what makes a camera-scanned or
 *  hand-typed VIN trustworthy enough to save. The references are published
 *  worked examples, not values computed by the code under test. */
describe('VIN check digit', () => {
  it('computes the published reference digits', () => {
    // NHTSA's worked example and two real North American VINs.
    expect(vinCheckDigit('1M8GDM9AXKP042788')).toBe('X')
    expect(vinCheckDigit('1HGCM82633A004352')).toBe('3')
    expect(vinCheckDigit('11111111111111111')).toBe('1')
  })

  it('verifies a correct VIN', () => {
    expect(checkVin('1HGCM82633A004352')).toEqual({ status: 'verified', vin: '1HGCM82633A004352' })
  })

  it('refuses a single wrong character where the digit is mandatory', () => {
    // Last character changed: the kind of error a scan or a typo produces.
    const check = checkVin('1HGCM82633A004353')
    expect(check).toEqual({ status: 'mismatch', vin: '1HGCM82633A004353', expected: '5' })
    expect(vinAcceptable('1HGCM82633A004353')).toBe(false)
  })

  it('applies the mandatory rule to China-built VINs too', () => {
    expect(checkVin('LFV2A21K0A3000000').status).toBe('mismatch')
  })

  it('accepts European and Japanese VINs whose position 9 is not a check digit', () => {
    // A large share of the GCC fleet — refusing these would refuse real cars.
    for (const vin of ['WVWZZZ1JZXW000001', 'JTNBE46KX73012845', 'KMHL14JA2NA221876']) {
      expect(checkVin(vin).status, vin).toBe('unverified')
      expect(vinAcceptable(vin), vin).toBe(true)
    }
  })

  it('leaves format errors to the format check', () => {
    expect(checkVin('1HGCM82633A00435').status).toBe('format')
    expect(checkVin('1HGCM82633A0O4352').status).toBe('format') // O is not a VIN character
    expect(checkVin('').status).toBe('empty')
    expect(vinAcceptable('')).toBe(true)
  })
})

describe('VIN normalisation', () => {
  it('strips display spacing and dashes and upper-cases', () => {
    expect(normalizeVin(' 1hgcm826 3 3a-004352 ')).toBe('1HGCM82633A004352')
  })

  it("drops the Code 39 label's leading import marker", () => {
    expect(normalizeVin('I1HGCM82633A004352')).toBe('1HGCM82633A004352')
    expect(checkVin('I1HGCM82633A004352').status).toBe('verified')
  })

  it('keeps an 18-character read that is not a marked VIN', () => {
    expect(normalizeVin('X1HGCM82633A004352')).toBe('X1HGCM82633A004352')
  })
})
