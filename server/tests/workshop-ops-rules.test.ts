/** The pure rules pack AC puts in the contract (BLK-013 wave 2): DOT date
 *  decoding, tyre age, storage days and fees, and checklist tallies. Both the
 *  server (which enforces them) and a client (which previews them) read these,
 *  so they are pinned here once, without a database. */
import { describe, expect, it } from 'vitest'
import {
  decodeDotDate,
  dotCode,
  mergeChecklistAnswers,
  storageDays,
  storageFeeHalalas,
  tallyChecklist,
  tyreAgeMonths,
} from '@salis/contract'

describe('DOT date codes', () => {
  it('decodes week then two-digit year', () => {
    expect(decodeDotDate('2523')).toEqual({ week: 25, year: 2023 })
    expect(decodeDotDate('0100')).toEqual({ week: 1, year: 2000 })
    expect(decodeDotDate('5324')).toEqual({ week: 53, year: 2024 })
  })

  it('rejects what is not a four-digit code with a real week', () => {
    for (const bad of ['0023', '5423', '9923', '253', '25233', 'AB23', '']) {
      expect(decodeDotDate(bad), bad).toBeNull()
      expect(dotCode.safeParse(bad).success, bad).toBe(false)
    }
    expect(dotCode.safeParse('2523').success).toBe(true)
  })

  it('ages a tyre in whole months from its ISO manufacture week', () => {
    /* Week 1 of 2024 starts Monday 1 January 2024. */
    expect(tyreAgeMonths('0124', new Date('2024-01-01T00:00:00Z'))).toBe(0)
    expect(tyreAgeMonths('0124', new Date('2025-01-01T00:00:00Z'))).toBe(12)
    expect(tyreAgeMonths('0124', new Date('2024-12-31T00:00:00Z'))).toBe(11)
    expect(tyreAgeMonths('9924', new Date())).toBeNull()
    /* A code dated after `at` is not a negative age. */
    expect(tyreAgeMonths('5230', new Date('2024-01-01T00:00:00Z'))).toBe(0)
  })
})

describe('storage days and fees', () => {
  const t0 = new Date('2026-09-01T08:00:00Z')
  const at = (hours: number) => new Date(t0.getTime() + hours * 3_600_000)

  it('counts every started day, and a same-minute release as one', () => {
    expect(storageDays(t0, t0)).toBe(1)
    expect(storageDays(t0, at(23))).toBe(1)
    expect(storageDays(t0, at(24))).toBe(1)
    expect(storageDays(t0, at(25))).toBe(2)
    expect(storageDays(t0, at(24 * 30))).toBe(30)
  })

  it('refuses an out before an in', () => {
    expect(() => storageDays(at(1), t0)).toThrow()
  })

  it('charges days × rate in integer halalas and refuses a fractional rate', () => {
    expect(storageFeeHalalas(t0, at(49), 2500)).toBe(7500)
    expect(storageFeeHalalas(t0, t0, 0)).toBe(0)
    expect(Number.isInteger(storageFeeHalalas(t0, at(24 * 365), 1999))).toBe(true)
    expect(() => storageFeeHalalas(t0, at(1), 12.5)).toThrow()
    expect(() => storageFeeHalalas(t0, at(1), -1)).toThrow()
  })
})

describe('checklist tallies', () => {
  const items = [{ key: 'a' }, { key: 'b' }, { key: 'c' }, { key: 'd' }]

  it('tallies results against the template and counts what is unanswered', () => {
    expect(
      tallyChecklist(items, [
        { key: 'a', result: 'pass' },
        { key: 'b', result: 'fail' },
        { key: 'c', result: 'na' },
      ]),
    ).toEqual({ pass: 1, attention: 0, fail: 1, na: 1, unanswered: 1 })
  })

  it('never counts an answer to a point the template does not have', () => {
    const tally = tallyChecklist(items, [{ key: 'zzz', result: 'fail' }])
    expect(tally.fail).toBe(0)
    expect(tally.unanswered).toBe(4)
  })

  it('merges later answers over earlier ones, in template order', () => {
    const merged = mergeChecklistAnswers(
      items,
      [
        { key: 'c', result: 'pass' },
        { key: 'a', result: 'fail' },
      ],
      [{ key: 'a', result: 'pass', note: 'fixed' }],
    )
    expect(merged).toEqual([
      { key: 'a', result: 'pass', note: 'fixed' },
      { key: 'c', result: 'pass' },
    ])
  })
})
