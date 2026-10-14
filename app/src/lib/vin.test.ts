import { describe, it, expect } from 'vitest'
import { checkVin, normalizeVin, vinAcceptable, vinCheckDigit, vinCheckDigitRequired } from './vin'

// 1HGCM82633A004352 computes check digit 3 (matches position 9).
const NA_VALID = '1HGCM82633A004352'
// Last character altered; position 9 stays '3' but the digit now computes to 5.
const NA_MISMATCH = '1HGCM82633A004353'
// Computes 'X' (remainder 10) and carries it in position 9.
const X_VIN = '1M8GDM9AXKP042788'
// European VIN: position 9 is 'Z' but the digit computes to 0.
const EU_UNVERIFIED = 'WVWZZZ1JZXW000001'
// Japanese VIN whose position 9 happens to match the computed 5.
const JP_VERIFIED = 'JHMCM56557C404453'
// China (L) VIN: position 9 is '5' but the digit computes to 7.
const CN_MISMATCH = 'L6T7844S5CN000001'

describe('normalizeVin', () => {
  it('upper-cases lower-case input', () => {
    expect(normalizeVin('1hgcm82633a004352')).toBe(NA_VALID)
  })

  it('strips spaces and dashes', () => {
    expect(normalizeVin('1HGCM 8263-3A00 4352')).toBe(NA_VALID)
  })

  it("drops the leading 'I' of an 18-character read that is otherwise a valid VIN", () => {
    expect(normalizeVin('I' + NA_VALID)).toBe(NA_VALID)
  })

  it("keeps an 18-character 'I' read whose remaining 17 are not a valid VIN", () => {
    expect(normalizeVin('IO' + NA_VALID.slice(1))).toBe('IO' + NA_VALID.slice(1))
  })

  it('returns a plain 17-character VIN unchanged', () => {
    expect(normalizeVin(NA_VALID)).toBe(NA_VALID)
  })

  it('returns an empty string for empty or whitespace-only input', () => {
    expect(normalizeVin('')).toBe('')
    expect(normalizeVin('   ')).toBe('')
    expect(normalizeVin(' - - ')).toBe('')
  })
})

describe('vinCheckDigit', () => {
  it('computes the numeric check digit of a real VIN', () => {
    expect(vinCheckDigit(NA_VALID)).toBe('3')
    expect(vinCheckDigit(JP_VERIFIED)).toBe('5')
    expect(vinCheckDigit(EU_UNVERIFIED)).toBe('0')
  })

  it("returns 'X' when the remainder is ten", () => {
    expect(vinCheckDigit(X_VIN)).toBe('X')
  })

  it('ignores whatever sits in position 9', () => {
    // Position 9 (index 8) carries weight 0, so substituting it must not move
    // the computed digit. Keep the length at 17 by replacing, not inserting.
    expect(vinCheckDigit(NA_VALID.slice(0, 8) + 'A' + NA_VALID.slice(9))).toBe('3')
  })
})

describe('vinCheckDigitRequired', () => {
  it.each(['1', '2', '3', '4', '5', 'L'])('is true for a WMI starting %s', (c) => {
    expect(vinCheckDigitRequired(c + NA_VALID.slice(1))).toBe(true)
  })

  it('is false for Japanese and European WMIs', () => {
    expect(vinCheckDigitRequired(JP_VERIFIED)).toBe(false)
    expect(vinCheckDigitRequired(EU_UNVERIFIED)).toBe(false)
    expect(vinCheckDigitRequired('SALLAAA14BA000001')).toBe(false)
    expect(vinCheckDigitRequired('ZFA19900000000001')).toBe(false)
  })
})

describe('checkVin', () => {
  it("returns 'empty' for an empty or blank string", () => {
    expect(checkVin('')).toEqual({ status: 'empty' })
    expect(checkVin('  - ')).toEqual({ status: 'empty' })
  })

  it("returns 'format' for fewer than 17 characters", () => {
    expect(checkVin('1HGCM8263')).toEqual({ status: 'format', vin: '1HGCM8263' })
  })

  it("returns 'format' for more than 17 characters", () => {
    expect(checkVin(NA_VALID + '1').status).toBe('format')
  })

  it("returns 'format' for an illegal character (I, O or Q)", () => {
    expect(checkVin('1HGCM82633A00435O').status).toBe('format')
    expect(checkVin('1HGCM82633A00435Q').status).toBe('format')
    expect(checkVin('1HGCM82633A00435I').status).toBe('format')
  })

  it("returns 'verified' for a North American VIN with a correct position 9", () => {
    expect(checkVin(NA_VALID)).toEqual({ status: 'verified', vin: NA_VALID })
  })

  it("returns 'verified' for a position 9 of 'X'", () => {
    expect(checkVin(X_VIN)).toEqual({ status: 'verified', vin: X_VIN })
  })

  it('normalises before checking', () => {
    expect(checkVin(' 1hgcm-82633-a004352 ')).toEqual({ status: 'verified', vin: NA_VALID })
  })

  it("returns 'verified' for a non-NA VIN whose position 9 happens to match", () => {
    expect(checkVin(JP_VERIFIED).status).toBe('verified')
  })

  it("returns 'mismatch' with the recomputed digit when a North American VIN is altered", () => {
    expect(checkVin(NA_MISMATCH)).toEqual({ status: 'mismatch', vin: NA_MISMATCH, expected: '5' })
    expect(vinCheckDigit(NA_MISMATCH)).toBe('5')
  })

  it("returns 'mismatch' for a China (L) VIN", () => {
    expect(checkVin(CN_MISMATCH)).toEqual({ status: 'mismatch', vin: CN_MISMATCH, expected: '7' })
  })

  it("returns 'unverified' for a non-NA/non-China VIN whose position 9 does not match", () => {
    expect(checkVin(EU_UNVERIFIED)).toEqual({ status: 'unverified', vin: EU_UNVERIFIED })
  })
})

describe('vinAcceptable', () => {
  it('accepts empty input', () => {
    expect(vinAcceptable('')).toBe(true)
  })

  it('accepts a verified VIN', () => {
    expect(vinAcceptable(NA_VALID)).toBe(true)
  })

  it('accepts an unverified VIN', () => {
    expect(vinAcceptable(EU_UNVERIFIED)).toBe(true)
  })

  it('accepts a malformed VIN, leaving format to the contract', () => {
    expect(vinAcceptable('1HGCM8263')).toBe(true)
  })

  it('rejects only a mismatch', () => {
    expect(vinAcceptable(NA_MISMATCH)).toBe(false)
    expect(vinAcceptable(CN_MISMATCH)).toBe(false)
  })
})
