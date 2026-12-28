import { describe, expect, it } from 'vitest'
import {
  crNumber,
  isCrNumber,
  isVatNumber,
  normalizeCrNumber,
  normalizeVatNumber,
  organizationProfileUpdate,
  partnerUpdate,
  vatNumber,
  zatcaSellerProblems,
} from '../src'

/** The one rule for a VAT and a commercial registration number: read either
 *  Arabic digit script as ASCII, trim, then check the shape. Every number here
 *  is made up. */

const VAT = '300000000000003'
const CR = '1010101010'

const VAT_CASES: [string, string, string | null][] = [
  ['ASCII digits', VAT, VAT],
  ['Arabic-Indic digits', '٣١٢٣٤٥٦٧٨٩٠٠٠٠٣', '312345678900003'],
  ['Eastern Arabic digits', '۳۱۲۳۴۵۶۷۸۹۰۰۰۰۳', '312345678900003'],
  ['both scripts at once', '٣00000000000۰۰۳', VAT],
  ['surrounding whitespace', ` \t${VAT}\n`, VAT],
  ['Arabic digits with surrounding whitespace', ' ٣٠٠٠٠٠٠٠٠٠٠٠٠٠٣ ', VAT],
  ['14 digits', '30000000000003', null],
  ['16 digits', '3000000000000003', null],
  ['14 Arabic digits', '٣٠٠٠٠٠٠٠٠٠٠٠٠٣', null],
  ['a first digit other than 3', '200000000000003', null],
  ['a last digit other than 3', '300000000000002', null],
  ['an Arabic first digit other than 3', '٢٠٠٠٠٠٠٠٠٠٠٠٠٠٣', null],
  ['a letter', '30000000A000003', null],
  ['Arabic letters', '٣٠٠٠٠٠٠٠أ٠٠٠٠٠٣', null],
  ['a space inside', '3000000 00000003', null],
  ['nothing', '', null],
  ['only whitespace', '   ', null],
]

const CR_CASES: [string, string, string | null][] = [
  ['ASCII digits', CR, CR],
  ['a first digit of 7', '7000000001', '7000000001'],
  ['a first digit of 4', '4030000001', '4030000001'],
  ['a first digit of 0', '0000000001', '0000000001'],
  ['Arabic-Indic digits', '١٢٣٤٥٦٧٨٩٠', '1234567890'],
  ['Eastern Arabic digits', '۱۲۳۴۵۶۷۸۹۰', '1234567890'],
  ['surrounding whitespace', ` ${CR} `, CR],
  ['9 digits', '101010101', null],
  ['11 digits', '10101010101', null],
  ['9 Arabic digits', '١٢٣٤٥٦٧٨٩', null],
  ['a letter', '10101O1010', null],
  ['a hyphen', '10101-1010', null],
  ['nothing', '', null],
]

describe('the VAT registration number rule', () => {
  it.each(VAT_CASES)('%s: %j → %j', (_name, input, stored) => {
    expect(normalizeVatNumber(input)).toBe(stored)
    expect(isVatNumber(input)).toBe(stored !== null)
    const parsed = vatNumber.safeParse(input)
    expect(parsed.success ? parsed.data : null).toBe(stored)
  })

  it('refuses with the message it always had', () => {
    expect(vatNumber.safeParse('12345').error?.issues.map((issue) => issue.message)).toEqual(['not a VAT number'])
  })
})

describe('the commercial registration number rule', () => {
  it.each(CR_CASES)('%s: %j → %j', (_name, input, stored) => {
    expect(normalizeCrNumber(input)).toBe(stored)
    expect(isCrNumber(input)).toBe(stored !== null)
    const parsed = crNumber.safeParse(input)
    expect(parsed.success ? parsed.data : null).toBe(stored)
  })

  it('refuses with the message it always had', () => {
    expect(crNumber.safeParse('12345').error?.issues.map((issue) => issue.message)).toEqual(['not a CR number'])
  })
})

describe('where the rule is used', () => {
  it('takes a missing value for what it is', () => {
    for (const missing of [null, undefined]) {
      expect(isVatNumber(missing)).toBe(false)
      expect(isCrNumber(missing)).toBe(false)
    }
  })

  it('hands a route the ASCII form, and still lets a number be cleared', () => {
    const typed = { vatNumber: '٣٠٠٠٠٠٠٠٠٠٠٠٠٠٣', crNumber: '۱۰۱۰۱۰۱۰۱۰' }
    expect(organizationProfileUpdate.parse(typed)).toEqual({ vatNumber: VAT, crNumber: CR })
    expect(partnerUpdate.parse(typed)).toEqual({ vatNumber: VAT, crNumber: CR })
    expect(organizationProfileUpdate.parse({ vatNumber: null, crNumber: null })).toEqual({ vatNumber: null, crNumber: null })
  })

  it('does not let a recorded number that is not in its stored form onto a CSR', () => {
    expect(zatcaSellerProblems({ vatNumber: '٣١٢٣٤٥٦٧٨٩٠٠٠٠٣', crNumber: '١٠١٠١٠١٠١٠' })).toEqual(['vat_invalid', 'cr_invalid'])
    expect(zatcaSellerProblems({ vatNumber: ' 312345678900003', crNumber: `${CR} ` })).toEqual(['vat_invalid', 'cr_invalid'])
  })
})
