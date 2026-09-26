/** `decodeVin` (packages/contract/src/vin-decode.ts) — the VIN Decoder's pure,
 *  offline structural decoding. No database and no network: these are unit
 *  tests of the ISO 3779 / 49 CFR 565 rules as implemented.
 */
import { describe, expect, it } from 'vitest'
import {
  WMI_SOURCE,
  WMI_TABLE,
  decodeVin,
  dotManufactureDate,
  modelYearCandidates,
  normalizeVin,
  vinCheckDigit,
} from '@salis/contract'

const TODAY = new Date('2026-09-26T00:00:00Z')

describe('check digit (49 CFR 565.15)', () => {
  it('computes the published worked example, including the X remainder', () => {
    /* The widely reproduced example VIN whose check digit is X (remainder 10). */
    expect(vinCheckDigit('1M8GDM9AXKP042788')).toBe('X')
  })

  it('computes a digit for a VIN of all ones (weights sum to 89, 89 mod 11 = 1)', () => {
    expect(vinCheckDigit('11111111111111111')).toBe('1')
  })

  it('is undefined for a character outside the VIN alphabet or a wrong length', () => {
    expect(vinCheckDigit('1M8GDM9AXKP04278O')).toBeNull()
    expect(vinCheckDigit('1M8GDM9AXKP04278')).toBeNull()
  })
})

describe('decodeVin', () => {
  it('splits WMI / VDS / VIS and validates a North American check digit as required', () => {
    const d = decodeVin('1M8GDM9AXKP042788', TODAY)
    expect(d.wellFormed).toBe(true)
    expect(d.wmi).toBe('1M8')
    expect(d.vds).toBe('GDM9AX')
    expect(d.vis).toBe('KP042788')
    expect(d.region).toBe('north_america')
    expect(d.checkDigit).toEqual({ actual: 'X', expected: 'X', matches: true, required: true })
    expect(d.plantCode).toBe('P')
    expect(d.serial).toBe('042788')
    /* Position 7 is numeric (`9`), so under 49 CFR 565.15 the year is in the
     * 1980–2009 cycle: K = 1989. */
    expect(d.modelYear).toEqual({ code: 'K', candidates: [1989, 2019], resolved: 1989 })
    /* 1M8 is not in the cited table, so no manufacturer is named. */
    expect(d.manufacturer).toBeNull()
  })

  it('reports a North American check-digit mismatch', () => {
    const d = decodeVin('1M8GDM9A1KP042788', TODAY)
    expect(d.checkDigit?.matches).toBe(false)
    expect(d.checkDigit?.required).toBe(true)
  })

  it('names a manufacturer only from the cited WMI table, and does not require the check digit outside North America', () => {
    const d = decodeVin('JTNBE46K X 73012845', TODAY)
    expect(d.normalized).toBe('JTNBE46KX73012845')
    expect(d.wellFormed).toBe(true)
    expect(d.region).toBe('asia')
    expect(d.manufacturer).toBe(WMI_TABLE.JTN)
    expect(d.manufacturer).toBe('Toyota car')
    expect(d.checkDigit?.required).toBe(false)
    /* Outside North America the year code alone cannot pick a cycle. */
    expect(d.modelYear?.code).toBe('7')
    expect(d.modelYear?.candidates).toEqual([2007])
    expect(d.modelYear?.resolved).toBeNull()
    expect(WMI_SOURCE).toMatch(/Wikibooks/)
  })

  it('resolves the 2010+ cycle from an alphabetic position 7 in North America', () => {
    /* Position 7 `A`, year code `L` → 2020 rather than 1990. */
    const d = decodeVin('1FTEW1EA0LFA88213', TODAY)
    expect(d.modelYear?.candidates).toEqual([1990, 2020])
    expect(d.modelYear?.resolved).toBe(2020)
  })

  it('refuses a malformed VIN rather than decoding part of it', () => {
    const shortOne = decodeVin('JTNBE46K', TODAY)
    expect(shortOne.wellFormed).toBe(false)
    expect(shortOne.problems).toContain('length')
    expect(shortOne.wmi).toBeNull()
    const withO = decodeVin('JTNBE46KX7301284O', TODAY)
    expect(withO.problems).toContain('characters')
  })

  it('flags an impossible year code', () => {
    const d = decodeVin('JTNBE46KX03012845', TODAY)
    expect(d.wellFormed).toBe(true)
    expect(d.problems).toContain('year_code')
    expect(d.modelYear).toBeNull()
  })

  it('marks a small manufacturer (WMI ending in 9)', () => {
    expect(decodeVin('1A9GDM9AXKP042788', TODAY).smallManufacturer).toBe(true)
  })

  it('normalizes spacing, hyphens and case', () => {
    expect(normalizeVin(' jtn-be46k x7 ')).toBe('JTNBE46KX7')
  })
})

describe('model-year candidates', () => {
  it('repeat every 30 years and stop at next year', () => {
    expect(modelYearCandidates('A', 2027)).toEqual([1980, 2010])
    expect(modelYearCandidates('Y', 2027)).toEqual([2000])
    expect(modelYearCandidates('T', 2027)).toEqual([1996, 2026])
    expect(modelYearCandidates('U', 2027)).toEqual([])
    expect(modelYearCandidates('0', 2027)).toEqual([])
  })
})

describe('DOT week-year', () => {
  it('is the Monday of that ISO week', () => {
    expect(dotManufactureDate('2423')).toBe('2023-06-12')
    expect(dotManufactureDate('0121')).toBe('2021-01-04')
    expect(dotManufactureDate('5423')).toBeNull()
  })
})
