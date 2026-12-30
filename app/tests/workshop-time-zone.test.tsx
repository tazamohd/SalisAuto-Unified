import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from './helpers/render'
import {
  DEFAULT_WORKSHOP_TIME_ZONE,
  storedDay,
  useWorkshopTimeZone,
  workshopDayOf,
  workshopTimeZone,
  workshopToday,
} from '@/lib/workshopTimeZone'
import { todayIso } from '@/lib/formatDate'

/** The workshop's time zone is the organization's own wherever the app knows
 *  it, with Asia/Riyadh only as the default — never a hard-coded Riyadh day
 *  for an organization that has recorded another zone. */

const live = vi.hoisted(() => ({ api: null as unknown }))
vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get orgSettingsApi() {
      return live.api
    },
  }
})

function effective(timezone: string | null) {
  return { settings: { timezone }, sources: {}, branchId: null }
}

function ZoneProbe() {
  return <span>{useWorkshopTimeZone()}</span>
}

beforeEach(() => {
  live.api = null
})

describe("the workshop's time zone", () => {
  it('uses Asia/Riyadh only as the default', () => {
    expect(DEFAULT_WORKSHOP_TIME_ZONE).toBe('Asia/Riyadh')
    expect(workshopTimeZone()).toBe('Asia/Riyadh')
    expect(workshopTimeZone(null)).toBe('Asia/Riyadh')
    expect(workshopTimeZone('')).toBe('Asia/Riyadh')
    expect(workshopTimeZone('not a zone')).toBe('Asia/Riyadh')
    expect(workshopTimeZone('Asia/Dubai')).toBe('Asia/Dubai')
  })

  it("reads the day in the organization's zone when one is given", () => {
    const instant = new Date('2026-12-17T21:00:00.000Z')
    /* 21:00 UTC is already the next day in Riyadh (+3). */
    expect(workshopToday(null, instant)).toBe('2026-12-18')
    expect(workshopToday('UTC', instant)).toBe('2026-12-17')
    expect(workshopToday('America/New_York', instant)).toBe('2026-12-17')
    expect(workshopDayOf(instant, 'Asia/Riyadh')).toBe('2026-12-18')
    expect(todayIso(instant, 'UTC')).toBe('2026-12-17')
    expect(todayIso(instant)).toBe('2026-12-18')
  })

  it('reads a stored date column as the day it was written, whatever the zone', () => {
    expect(storedDay('2026-12-17')).toBe('2026-12-17')
    expect(storedDay('2026-12-17T00:00:00.000Z')).toBe('2026-12-17')
    expect(storedDay(null)).toBeNull()
    expect(storedDay('')).toBeNull()
    expect(storedDay('not a date')).toBeNull()
  })

  it("uses the organization's recorded zone where the app knows it", async () => {
    live.api = { effective: async () => effective('America/New_York') }
    renderWithProviders(<ZoneProbe />)
    expect(await screen.findByText('America/New_York')).toBeInTheDocument()
  })

  it('falls back to Asia/Riyadh when the organization has not set a zone', async () => {
    live.api = { effective: async () => effective(null) }
    renderWithProviders(<ZoneProbe />)
    expect(await screen.findByText('Asia/Riyadh')).toBeInTheDocument()
  })

  it('falls back to Asia/Riyadh on a fixture build with no settings read', async () => {
    live.api = null
    renderWithProviders(<ZoneProbe />)
    expect(await screen.findByText('Asia/Riyadh')).toBeInTheDocument()
  })
})
