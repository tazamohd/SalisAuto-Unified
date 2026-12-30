import { describe, expect, it } from 'vitest'
import { rules } from '@contract'
import { endOfWorkshopDay, estimateValidity } from '@/lib/estimate-validity'

/** FIX-010 — an estimate's validity, read the way the server reads it.
 *
 *  The screen's copy must never call a quote live that the server's approval
 *  would refuse as stale, nor stale one it would approve. The contract's
 *  `checkEstimateFresh` is the rule the approve route runs; this holds the
 *  app's reading to it at the edges that matter. */

const NOW = Date.parse('2026-10-31T12:00:00.000Z')
const iso = (ms: number) => new Date(ms).toISOString()

describe('estimateValidity agrees with checkEstimateFresh (FIX-010)', () => {
  const cases: Array<[string, string]> = [
    ['a day ahead', iso(NOW + 86_400_000)],
    ['a millisecond ahead', iso(NOW + 1)],
    ['the exact instant', iso(NOW)],
    ['a millisecond past', iso(NOW - 1)],
    ['a year past', iso(NOW - 365 * 86_400_000)],
  ]
  for (const [label, until] of cases) {
    it(`${label}`, () => {
      const serverRefuses = rules.checkEstimateFresh({ validUntil: until, now: new Date(NOW) }) !== null
      const reading = estimateValidity({ status: 'sent', validUntil: until }, NOW)
      expect(reading.kind).toBe(serverRefuses ? 'lapsed' : 'valid')
    })
  }

  it('a server-null date is "none", which the server never refuses as stale', () => {
    expect(rules.checkEstimateFresh({ validUntil: null })).toBeNull()
    expect(estimateValidity({ status: 'sent', validUntil: null }, NOW)).toEqual({ kind: 'none' })
  })
})

describe('estimateValidity states (FIX-010)', () => {
  it('a row without the field is unknown, not "no date"', () => {
    expect(estimateValidity({ status: 'sent' }, NOW)).toEqual({ kind: 'unknown' })
  })

  it('an estimate marked expired has lapsed whatever its date says', () => {
    const until = iso(NOW + 86_400_000)
    expect(estimateValidity({ status: 'expired', validUntil: until }, NOW)).toEqual({ kind: 'lapsed', until })
    expect(estimateValidity({ status: 'expired', validUntil: null }, NOW)).toEqual({ kind: 'lapsed', until: null })
  })

  it('an unparseable date is not treated as a deadline', () => {
    expect(estimateValidity({ status: 'sent', validUntil: 'not a date' }, NOW)).toEqual({ kind: 'none' })
  })
})

describe('endOfWorkshopDay (FIX-010)', () => {
  it('ends the chosen day in Riyadh, whatever zone the browser is in', () => {
    expect(endOfWorkshopDay('2026-10-31')).toBe('2026-10-31T20:59:59.000Z')
  })

  it('that instant still reads as the chosen day in Riyadh', () => {
    const at = endOfWorkshopDay('2026-10-31') as string
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(new Date(at))
    expect(day).toBe('2026-10-31')
  })

  it('no day chosen, or a malformed one, is no date', () => {
    expect(endOfWorkshopDay('')).toBeNull()
    expect(endOfWorkshopDay('31/10/2026')).toBeNull()
    expect(endOfWorkshopDay('2026-02-30')).toBeNull()
  })
})
