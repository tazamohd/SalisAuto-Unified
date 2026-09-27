/** The pack AJ pricing methods (`packages/contract/src/rules/predictive.ts`), as pure
 *  functions on constructed numbers. The contract package has no test runner
 *  of its own; its rules are tested here, beside `rules.test.ts`, like every
 *  other rule it exports. Each case is worked by hand in the comment so the
 *  expected value is not just the function's own output copied back. */
import { describe, expect, it } from 'vitest'
import {
  marginBps,
  marginSuggestion,
  priceForMarginBps,
} from '@salis/contract/rules'

describe('margins', () => {
  it('gross margin on the sell price, in basis points', () => {
    expect(marginBps(10_000, 6_000)).toBe(4000)
    expect(marginBps(7_000, 6_000)).toBe(1428)
    expect(marginBps(5_000, 6_000)).toBe(-2000)
    expect(marginBps(0, 6_000)).toBeNull()
    expect(marginBps(10_000, null)).toBeNull()
  })

  it('finds the lowest whole-halala price that reaches a target margin', () => {
    expect(priceForMarginBps(6_000, 2500)).toBe(8000)
    expect(priceForMarginBps(6_000, 3500)).toBe(9231) // 9230.77 up
    expect(priceForMarginBps(6_000, 10_000)).toBeNull()
  })

  it('suggests the nearest band edge and nothing inside the band', () => {
    expect(marginSuggestion({ priceHalalas: 7_000, costHalalas: 6_000, minBps: 2500, maxBps: 3500 })).toEqual({
      position: 'below',
      marginBps: 1428,
      suggestedPriceHalalas: 8000,
    })
    const above = marginSuggestion({ priceHalalas: 10_000, costHalalas: 6_000, minBps: 2500, maxBps: 3500 })
    expect(above).toEqual({ position: 'above', marginBps: 4000, suggestedPriceHalalas: 9231 })
    expect(marginBps(9231, 6000)).toBeLessThanOrEqual(3500)
    expect(marginSuggestion({ priceHalalas: 8_500, costHalalas: 6_000, minBps: 2500, maxBps: 3500 })).toEqual({
      position: 'within',
      marginBps: 2941,
      suggestedPriceHalalas: null,
    })
    expect(marginSuggestion({ priceHalalas: 8_500, costHalalas: null, minBps: 2500, maxBps: 3500 })).toBeNull()
    expect(marginSuggestion({ priceHalalas: 8_500, costHalalas: 6_000, minBps: 4000, maxBps: 3000 })).toBeNull()
  })
})
