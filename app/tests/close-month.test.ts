import { describe, expect, it } from 'vitest'
import { defaultPeriod, monthBounds } from '@/screens/accounting/close-month'
import type { FiscalPeriodRow } from '@/data/repository'

function row(period: string, status: 'open' | 'locked'): FiscalPeriodRow {
  return { period, status, note: null, lockedAt: null, lockedBy: null, reopenedAt: null, reopenReason: null }
}

describe('monthBounds', () => {
  it('ends a month on its real last day, leap years included', () => {
    expect(monthBounds('2026-01')).toEqual({ from: '2026-01-01', to: '2026-01-31' })
    expect(monthBounds('2026-04')).toEqual({ from: '2026-04-01', to: '2026-04-30' })
    expect(monthBounds('2026-02')?.to).toBe('2026-02-28')
    expect(monthBounds('2028-02')?.to).toBe('2028-02-29')
    expect(monthBounds('2026-12')?.to).toBe('2026-12-31')
  })

  it('refuses text that is not a month', () => {
    expect(monthBounds('2026-13')).toBeNull()
    expect(monthBounds('2026-00')).toBeNull()
    expect(monthBounds('2026-1')).toBeNull()
    expect(monthBounds('2026-01-15')).toBeNull()
    expect(monthBounds('')).toBeNull()
  })
})

describe('defaultPeriod', () => {
  it('opens on the first open month after the current one', () => {
    const rows = [row('2026-11', 'open'), row('2026-10', 'open'), row('2026-09', 'locked')]
    expect(defaultPeriod(rows)).toBe('2026-10')
  })

  it('skips a month that is already closed', () => {
    const rows = [row('2026-11', 'open'), row('2026-10', 'locked'), row('2026-09', 'open')]
    expect(defaultPeriod(rows)).toBe('2026-09')
  })

  it('falls back to the only open month, then to the first row, then to null', () => {
    expect(defaultPeriod([row('2026-11', 'open'), row('2026-10', 'locked')])).toBe('2026-11')
    expect(defaultPeriod([row('2026-11', 'locked'), row('2026-10', 'locked')])).toBe('2026-11')
    expect(defaultPeriod([])).toBeNull()
  })
})
