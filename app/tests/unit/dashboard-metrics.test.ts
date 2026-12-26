import { describe, expect, it } from 'vitest'
import type { InvoiceSummary } from '@/data/repository'
import { netInvoiced, percentChange, revenueRanges } from '@/screens/dashboard-metrics'

/** The Dashboard's Total Revenue KPI used to render a hardcoded
 *  `value="$128,450"` and a fabricated `+12%` badge regardless of what the
 *  period actually did. Wiring it to `GET /invoices/summary` means a real
 *  division now runs on every render, including the period when there is no
 *  prior month to compare against (a zero base) — exactly the shape that used
 *  to render `NaN%` or `Infinity%` elsewhere in the app. */

describe('netInvoiced', () => {
  const summary = { invoicedHalalas: 11_500 } as InvoiceSummary
  const period = { netInvoicedHalalas: -2_300 } as InvoiceSummary['period']

  it('is the period net of its notes, negative when the notes are larger', () => {
    expect(netInvoiced({ ...summary, period })).toBe(-2_300)
  })

  it('is the gross figure when the server sends no period', () => {
    expect(netInvoiced(summary)).toBe(11_500)
    expect(netInvoiced({ ...summary, period: null })).toBe(11_500)
  })
})

describe('percentChange', () => {
  it('computes a normal increase and decrease', () => {
    expect(percentChange(150, 100)).toBe(50)
    expect(percentChange(50, 100)).toBe(-50)
  })

  it('is null on a zero base rather than Infinity or NaN', () => {
    expect(percentChange(100, 0)).toBeNull()
    expect(percentChange(0, 0)).toBeNull()
  })

  it('is null on a negative base rather than a nonsensical sign flip', () => {
    expect(percentChange(100, -50)).toBeNull()
  })

  it('is null on non-finite input instead of propagating NaN/Infinity', () => {
    expect(percentChange(NaN, 100)).toBeNull()
    expect(percentChange(100, NaN)).toBeNull()
    expect(percentChange(Infinity, 100)).toBeNull()
    expect(percentChange(100, Infinity)).toBeNull()
  })

  it('never returns a non-finite number', () => {
    for (const [current, previous] of [
      [0, 0],
      [1, 0],
      [-1, 0],
      [NaN, 5],
      [5, NaN],
      [Infinity, 5],
      [5, -Infinity],
    ] as const) {
      const result = percentChange(current, previous)
      expect(result === null || Number.isFinite(result)).toBe(true)
    }
  })
})

describe('revenueRanges', () => {
  it('runs from the first of this month to today, against the whole of last month', () => {
    expect(revenueRanges('2026-09-17')).toEqual({
      thisMonth: { from: '2026-09-01', to: '2026-09-17' },
      lastMonth: { from: '2026-08-01', to: '2026-08-31' },
    })
  })

  it('crosses the year end and finds the last day of February', () => {
    expect(revenueRanges('2026-01-01').lastMonth).toEqual({ from: '2025-12-01', to: '2025-12-31' })
    expect(revenueRanges('2028-03-31').lastMonth).toEqual({ from: '2028-02-01', to: '2028-02-29' })
  })
})
