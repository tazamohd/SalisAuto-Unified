/** The Saudi plate format (`rules/plates.ts`, audit C6): what the vehicle form,
 *  the new job card, the booking form and the customer's own form accept, and
 *  the one written form that makes two spellings the same car. */
import { describe, expect, it } from 'vitest'
import { plateKey } from '../src'
import {
  isSaudiPlate,
  normalizeSaudiPlate,
  plateAccepted,
  SAUDI_PLATE_LETTERS,
  saudiPlateKeys,
} from '../src/rules'

describe('an ordinary Saudi plate', () => {
  it.each([
    'ABJ 1234',
    'abj1234',
    'A B J 1 2 3 4',
    '1234 ABJ',
    '1234ABJ',
    'ابح ١٢٣٤',
    'ا ب ح 1234',
    '١٢٣٤ ا ب ح',
    'أبح۱۲۳۴',
    'ABJ ١٢٣٤',
    'ABJ-1234',
  ])('reads %s as ABJ 1234', (typed) => {
    expect(normalizeSaudiPlate(typed)).toBe('ABJ 1234')
  })

  it('reads through the invisible direction marks a pasted plate carries', () => {
    for (const mark of '\u200b\u200e\u200f\u202a\u202b\u202c\u202d\u202e\u2066\u2067\u2068\u2069') {
      expect(normalizeSaudiPlate(`${mark}ا${mark}بح ${mark}١٢٣٤${mark}`)).toBe('ABJ 1234')
    }
  })

  it('is the 17 printed letters, each with its Latin partner', () => {
    expect(SAUDI_PLATE_LETTERS.map(([arabic]) => arabic).join('')).toBe('ابحدرسصطعقكلمنهوى')
    expect(SAUDI_PLATE_LETTERS.map(([, latin]) => latin).join('')).toBe('ABJDRSXTEGKLZNHUV')
    for (const [arabic, latin] of SAUDI_PLATE_LETTERS) {
      expect(normalizeSaudiPlate(`${arabic}${arabic}${arabic} 7`)).toBe(`${latin}${latin}${latin} 7`)
    }
    expect(normalizeSaudiPlate('ييي 7')).toBe('VVV 7')
  })

  it('takes one to four digits and keeps a leading zero', () => {
    expect(['ABJ 1', 'ABJ 12', 'ABJ 123'].every(isSaudiPlate)).toBe(true)
    expect(normalizeSaudiPlate('ABJ 0012')).toBe('ABJ 0012')
  })

  it.each([
    ['a letter not on the list', 'ABC 1234'],
    ['an Arabic letter not on the list', 'ابج 1234'],
    ['five digits', 'ABJ 12345'],
    ['no digit', 'ABJ'],
    ['two letters', 'AB 1234'],
    ['four letters', 'ABJD 123'],
    ['letters on both sides', 'A 1234 BJ'],
    ['the audit’s test car', 'AUDITTEST 99999'],
    ['nothing', ''],
  ])('refuses %s', (_why, typed) => {
    expect(normalizeSaudiPlate(typed)).toBeNull()
    expect(plateAccepted(typed)).toBe(false)
  })
})

describe('the ways a plate may already be stored', () => {
  it('are both alphabets in both orders, as the database key spells them', () => {
    const keys = saudiPlateKeys('ABJ 1234')
    for (const stored of ['ABJ 1234', '1234 ABJ', 'ابح ١٢٣٤', '1234 أبح']) expect(keys).toContain(plateKey(stored))
    expect(keys).not.toContain(plateKey('ABJ 1235'))
    expect(keys).not.toContain(plateKey('JBA 1234'))
  })

  it('are none for a plate that does not follow the format', () => {
    expect(saudiPlateKeys('CD 1234')).toEqual([])
  })
})

describe('what a form may save', () => {
  it('takes any plate as Other plate', () => {
    expect(plateAccepted('DUBAI A 12345', { other: true })).toBe(true)
  })

  it('leaves a saved plate alone, and re-judges it once it changes', () => {
    expect(plateAccepted('audit-0001', { saved: 'AUDIT 0001' })).toBe(true)
    expect(plateAccepted('AUDIT 0002', { saved: 'AUDIT 0001' })).toBe(false)
  })
})
