import { describe, expect, it } from 'vitest'
import { formatDualDate } from '@/lib/format'

describe('formatDualDate', () => {
  it('pairs the Umm al-Qura day with the Gregorian one (MASTER §9)', () => {
    expect(formatDualDate(new Date('2026-10-24T09:00:00Z'))).toEqual({
      hijri: 'السبت 13 جمادى الأولى 1448هـ',
      gregorian: 'Sat 24 Oct 2026',
    })
  })

  it('reads the day in Riyadh time, so a late UTC evening is already tomorrow', () => {
    // 22:30 UTC is 01:30 the next morning in Riyadh (UTC+3).
    expect(formatDualDate('2026-10-24T22:30:00Z')).toEqual({
      hijri: 'الأحد 14 جمادى الأولى 1448هـ',
      gregorian: 'Sun 25 Oct 2026',
    })
  })

  it('returns null for a value that is not a date', () => {
    expect(formatDualDate('not a date')).toBeNull()
  })
})
