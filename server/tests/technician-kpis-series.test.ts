/** The arithmetic of the technician KPI series. */
import { describe, expect, it } from 'vitest'
import { kpiSeries, type KpiDayInput } from '@salis/contract/rules'

const day = (date: string, clocked: number, billed: number, scheduled: number): KpiDayInput => ({
  date,
  clockedMinutes: clocked,
  billedMinutes: billed,
  scheduledMinutes: scheduled,
})

/* 2026-03-07 is a Saturday, so a Sunday week start splits the range in two. */
const base = { from: '2026-03-07', to: '2026-03-09', weekStartsOn: 0, rostered: true }

describe('kpiSeries', () => {
  it('splits weeks on the policy week start and clips them to the range', () => {
    const { buckets, totals } = kpiSeries({
      ...base,
      bucket: 'week',
      dayMinutes: 420,
      days: [day('2026-03-07', 400, 210, 0), day('2026-03-08', 0, 0, 480), day('2026-03-09', 500, 360, 480)],
    })
    expect(buckets).toEqual([
      {
        start: '2026-03-07',
        end: '2026-03-07',
        clockedMinutes: 400,
        billedMinutes: 210,
        scheduledMinutes: 0,
        availableMinutes: 420,
        utilisationBps: 5000,
        billedToClockedBps: 5250,
      },
      {
        start: '2026-03-08',
        end: '2026-03-09',
        clockedMinutes: 500,
        billedMinutes: 360,
        scheduledMinutes: 960,
        availableMinutes: 960,
        utilisationBps: 3750,
        billedToClockedBps: 7200,
      },
    ])
    expect(totals).toMatchObject({ availableMinutes: 1380, utilisationBps: 4130 })
  })

  it('reports utilisation as unavailable, never an assumed eight hours, when a worked day has no length', () => {
    const { buckets, totals } = kpiSeries({
      ...base,
      bucket: 'day',
      dayMinutes: null,
      rostered: false,
      days: [day('2026-03-07', 400, 210, 0)],
    })
    expect(buckets[0]).toMatchObject({ availableMinutes: null, utilisationBps: null, scheduledMinutes: null })
    expect(totals.utilisationBps).toBeNull()
    expect(buckets[1]).toMatchObject({ clockedMinutes: 0, availableMinutes: null, billedToClockedBps: null })
  })
})
