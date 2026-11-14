/** The contract side of the year-end close (finance F2-08).
 *
 *  Both things pinned here are pinned because something else keys off them and
 *  would fail silently if they moved:
 *
 *   - `YEAR_END_CLOSE_SOURCE` is the value the posting gateway's one exemption
 *     from the fiscal-period lock matches on, and the value three reports
 *     exclude from a period's trading figures. A typo in it does not error;
 *     it turns the exemption and all three exclusions off at once.
 *   - the close request carries **no amount**. Every figure is the server's
 *     arithmetic over the posted ledger (§A10); a schema that accepted a
 *     number would let a year be closed at a figure the ledger does not hold,
 *     and the entry would still balance.
 */
import { describe, expect, it } from 'vitest'
import { RETAINED_EARNINGS_CODE, YEAR_END_CLOSE_SOURCE, yearEndCloseCreate } from '../src/index'

describe('the year-end close source', () => {
  it('is the exact string the gateway exemption and the report exclusions match on', () => {
    expect(YEAR_END_CLOSE_SOURCE).toBe('year_end_close')
  })

  it('carries the result to a retained-earnings account that is not the owner equity account', () => {
    expect(RETAINED_EARNINGS_CODE).toBe('3100')
    /* `3000 Owner's Equity` is contributed capital. Posting accumulated
     * profit to it would make the two unseparable afterwards. */
    expect(RETAINED_EARNINGS_CODE).not.toBe('3000')
  })
})

describe('yearEndCloseCreate', () => {
  it('accepts a year and an optional note', () => {
    expect(yearEndCloseCreate.parse({ year: 2025 })).toEqual({ year: 2025 })
    expect(yearEndCloseCreate.parse({ year: 2025, note: 'Audit signed off' })).toEqual({
      year: 2025,
      note: 'Audit signed off',
    })
  })

  it('accepts no amount of any kind — the figures are the server’s', () => {
    for (const extra of [
      { netIncomeHalalas: 100_00 },
      { revenueHalalas: 100_00 },
      { retainedEarningsAfterHalalas: 100_00 },
      { entryDate: '2025-12-31' },
    ]) {
      expect(yearEndCloseCreate.safeParse({ year: 2025, ...extra }).success).toBe(false)
    }
  })

  it('refuses a year that is not a plain four-digit year in range', () => {
    for (const year of [1999, 2201, 2025.5, '2025']) {
      expect(yearEndCloseCreate.safeParse({ year }).success, String(year)).toBe(false)
    }
    expect(yearEndCloseCreate.safeParse({}).success).toBe(false)
  })
})
