/** The offline VIN decoder in `@salis/contract` (BLK-013, VIN Decoder).
 *
 *  Pure unit tests — no database. Each real VIN below is one whose structure is
 *  published: `1M8GDM9AXKP042788` is the worked example of the 49 CFR 565
 *  check-digit computation (its check digit is `X`), `1HGCM82633A004352` a 2003
 *  Honda Accord built in Ohio, `JH4KA7561PC008269` a 1993 Acura Legend built in
 *  Japan. The rest are built on real WMIs with the check digit computed, and
 *  say so, because a test that invents a "real" VIN is testing its own guess.
 */
import { describe, expect, it } from 'vitest'
import {
  WMI_TABLE,
  checkDigitRequired,
  computeCheckDigit,
  decodeVin,
  modelYearCandidates,
  normaliseVin,
  vinRegion,
} from '@salis/contract'

const NOW = new Date('2026-09-26T00:00:00Z')

/** A VIN with position 9 replaced by its computed check digit. */
function withCheckDigit(vin: string): string {
  return vin.slice(0, 8) + computeCheckDigit(vin) + vin.slice(9)
}

describe('decodeVin — published VINs', () => {
  it('validates the 49 CFR 565 worked example, whose check digit is X', () => {
    const d = decodeVin('1M8GDM9AXKP042788', NOW)
    expect(d.valid).toBe(true)
    expect(d.checkDigit).toEqual({ required: true, status: 'valid', expected: 'X', actual: 'X' })
    expect(d.region).toBe('North America')
    /* 1M8 is not in the bundled table — reported unmatched, never guessed. */
    expect(d.matched).toBe(false)
    expect(d.manufacturer).toBeNull()
    expect(d.country).toBe('United States')
    /* Position 7 is a digit, so the North-American rule puts K in 1989. */
    expect(d.modelYearCandidates).toEqual([1989, 2019])
    expect(d.modelYear).toBe(1989)
    expect(d.modelYearBasis).toBe('position_7_rule')
  })

  it('decodes a 2003 Honda Accord built in the United States', () => {
    const d = decodeVin('1HGCM82633A004352', NOW)
    expect(d.valid).toBe(true)
    expect(d.checkDigit.status).toBe('valid')
    expect(d.wmi).toBe('1HG')
    expect(d.make).toBe('Honda')
    expect(d.country).toBe('United States')
    expect(d.modelYear).toBe(2003)
    /* The VDS is returned raw, never decoded into a model name. */
    expect(d.vds).toBe('CM8263')
    expect(d.plantCode).toBe('A')
    expect(d.serial).toBe('004352')
  })

  it('reports the check digit as not applicable outside North America and China, even when it matches', () => {
    const d = decodeVin('JH4KA7561PC008269', NOW)
    expect(d.make).toBe('Acura')
    expect(d.country).toBe('Japan')
    expect(d.checkDigit.required).toBe(false)
    expect(d.checkDigit.status).toBe('not_applicable')
    /* Honda applies the digit anyway; the decoder still says so. */
    expect(d.checkDigit.expected).toBe(d.checkDigit.actual)
    expect(d.valid).toBe(true)
    /* P is 1993 or 2023. Outside North America there is no position-7 rule,
     * so both are returned and the pick is marked as an inference. */
    expect(d.modelYearCandidates).toEqual([1993, 2023])
    expect(d.modelYearBasis).toBe('latest_plausible')
  })
})

describe('decodeVin — rules', () => {
  it('fails a North-American VIN whose check digit is wrong', () => {
    const d = decodeVin('1HGCM82623A004352', NOW)
    expect(d.checkDigit).toMatchObject({ required: true, status: 'invalid', expected: '3', actual: '2' })
    expect(d.valid).toBe(false)
  })

  it('does not fail a European VIN whose position 9 is not a check digit', () => {
    const vin = 'WBA3A5C51CF256985'
    expect(computeCheckDigit(vin)).not.toBe(vin.charAt(8))
    const d = decodeVin(vin, NOW)
    expect(d.checkDigit.status).toBe('not_applicable')
    expect(d.valid).toBe(true)
    expect(d.make).toBe('BMW')
    expect(d.region).toBe('Europe')
  })

  it('requires the check digit for China (GB 16735)', () => {
    expect(checkDigitRequired('LSJ')).toBe(true)
    const good = withCheckDigit('LSJA24U98MN000001')
    expect(decodeVin(good, NOW).checkDigit.status).toBe('valid')
    expect(decodeVin(good, NOW).make).toBe('MG')
    const bad = good.slice(0, 8) + (good.charAt(8) === '0' ? '1' : '0') + good.slice(9)
    expect(decodeVin(bad, NOW).valid).toBe(false)
  })

  it('refuses the wrong length and the letters I, O and Q', () => {
    expect(decodeVin('1HGCM82633A00435', NOW).problems).toContain('length')
    expect(decodeVin('1HGCM82633A0043521', NOW).problems).toContain('length')
    const withO = decodeVin('1HGCM8263OA004352', NOW)
    expect(withO.problems).toContain('characters')
    expect(withO.valid).toBe(false)
    expect(withO.checkDigit.expected).toBeNull()
    expect(withO.modelYear).toBeNull()
  })

  it('normalises case, spaces and hyphens before decoding', () => {
    expect(normaliseVin(' 1hgcm-8263 3a004352 ')).toBe('1HGCM82633A004352')
    expect(decodeVin('1hgcm8263-3a004352', NOW).valid).toBe(true)
  })

  it('computes a remainder of 10 as X', () => {
    expect(computeCheckDigit('1M8GDM9A0KP042788')).toBe('X')
  })

  it('never offers a model year in the future', () => {
    /* Y is 2000 or 2030; in 2026 only 2000 (and next year's 2027) can exist. */
    expect(modelYearCandidates('Y', 2027)).toEqual([2000])
    expect(modelYearCandidates('0', 2027)).toEqual([])
    expect(modelYearCandidates('U', 2027)).toEqual([])
    const d = decodeVin(withCheckDigit('KMHD841CBYU000001'), NOW)
    expect(d.modelYearCandidates).toEqual([2000])
  })

  it('uses a letter at position 7 to place a North-American model year from 2010', () => {
    const d = decodeVin(withCheckDigit('1FTEW1EP0LF000001'), NOW)
    /* L is 1990 or 2020; position 7 is a letter, so 2020. */
    expect(d.modelYearCandidates).toEqual([1990, 2020])
    expect(d.modelYear).toBe(2020)
    expect(d.make).toBe('Ford')
  })

  it('reports an unknown WMI as unmatched with its region, not a guessed maker', () => {
    const d = decodeVin(withCheckDigit('XTA21099000000001'), NOW)
    expect(d.matched).toBe(false)
    expect(d.make).toBeNull()
    expect(d.region).toBe('Europe')
  })

  it('matches the makes common in the Saudi market', () => {
    const cases: [string, string][] = [
      ['JTDBR32E', 'Toyota'],
      ['JTHBK1GG', 'Lexus'],
      ['JN8AY2NY', 'Nissan'],
      ['KMHD841C', 'Hyundai'],
      ['KNAGM412', 'Kia'],
      ['WDDGF8AB', 'Mercedes-Benz'],
      ['WAUZZZ8V', 'Audi'],
      ['WVWZZZ1K', 'Volkswagen'],
      ['JMYLRV93', 'Mitsubishi'],
      ['JM1BL1SF', 'Mazda'],
      ['MPATFS86', 'Isuzu'],
      ['LS5A3DKE', 'Changan'],
      ['L6T79P2N', 'Geely'],
      ['1GNSKCKC', 'Chevrolet'],
    ]
    for (const [prefix, make] of cases) {
      const d = decodeVin(withCheckDigit(`${prefix}0NA000001`), NOW)
      expect(d.make, prefix).toBe(make)
      expect(d.matched, prefix).toBe(true)
    }
  })

  it('is deterministic for a fixed date', () => {
    expect(decodeVin('JH4KA7561PC008269', NOW)).toEqual(decodeVin('JH4KA7561PC008269', NOW))
  })
})

describe('the bundled WMI table', () => {
  it('holds only three-character codes a VIN can actually start with', () => {
    for (const [wmi, entry] of Object.entries(WMI_TABLE)) {
      expect(wmi, wmi).toMatch(/^[A-HJ-NPR-Z0-9]{3}$/)
      expect(vinRegion(wmi.charAt(0)), wmi).not.toBeNull()
      expect(entry.make.length, wmi).toBeGreaterThan(0)
    }
  })
})
