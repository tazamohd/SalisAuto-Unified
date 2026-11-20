import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { TechnicianPortalAttendance } from '@/screens/portals/technician/TechnicianPortalAttendance'

/** Technician Portal · Attendance (BLK-013, pack T).
 *
 *  Its mock claimed "18 present days" beside eight visible rows. Now every
 *  figure is the server's summary (`GET /time-clock/summary`): pinned by giving
 *  the endpoint totals no visible row could add up to. Lateness and overtime
 *  must read "Not configured" while the org has not set them — never `0`. In a
 *  build with no API there is no summary at all, and no tile pretends to be one. */

type Api = Record<string, (...args: unknown[]) => Promise<unknown>>
const live = vi.hoisted(() => ({ api: null as Api | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get timeClockApi() {
      return live.api
    },
  }
})

const POLICY = {
  timeZone: 'Asia/Riyadh',
  weekStartsOn: 0,
  shiftStartMinute: null,
  lateGraceMinutes: 0,
  standardDayMinutes: null,
  paidBreaks: false,
  maxShiftMinutes: 960,
  configured: false,
}

function summaryFor(q: { from?: string } | undefined) {
  const month = Boolean(q?.from)
  return {
    from: month ? '2026-09-01' : '2026-09-20',
    to: month ? '2026-09-30' : '2026-09-26',
    timeZone: 'Asia/Riyadh',
    weekStartsOn: 0,
    lateTracked: false,
    overtimeTracked: false,
    days: [
      {
        date: '2026-09-24',
        technicianId: '01TECH00000000000000000001',
        technicianName: 'Saeed Al-Zahrani',
        shifts: 1,
        firstInAt: '2026-09-24T05:02:00.000Z',
        lastOutAt: '2026-09-24T13:10:00.000Z',
        workedMinutes: 458,
        breakMinutes: 30,
        openShift: false,
        late: null,
        overtimeMinutes: null,
      },
    ],
    weeks: [],
    totals: {
      presentDays: month ? 17 : 4,
      workedMinutes: month ? 6000 : 1800,
      breakMinutes: 300,
      lateDays: null,
      overtimeMinutes: null,
      openShifts: 0,
      needsCorrection: 0,
    },
  }
}

beforeEach(() => {
  live.api = null
})

describe('TechnicianPortalAttendance', () => {
  it('demo: no summary, no invented days, and says a live server is needed', async () => {
    const { TechnicianPortalAttendance } = await import('@/screens/portals/technician/TechnicianPortalAttendance')
    const { container } = renderWithProviders(<TechnicianPortalAttendance />, { role: 'technician' })

    expect(await screen.findByText('Clocking in needs a live server')).toBeInTheDocument()
    expect(await screen.findByText('No time entries recorded')).toBeInTheDocument()
    expect(container.textContent).not.toContain('Present Days')
    expect(container.textContent).not.toMatch(/\d+:\d{2}/)
  })

  it("live: shows the server's month, with late and overtime not configured", async () => {
    const summary = vi.fn(async (q?: unknown) => summaryFor(q as { from?: string }))
    live.api = {
      current: async () => ({
        serverNow: '2026-09-26T07:30:00.000Z',
        linked: true,
        technician: { id: '01TECH00000000000000000001', name: 'Saeed Al-Zahrani' },
        entry: null,
        needsCorrection: false,
        policy: POLICY,
      }),
      summary,
    }
    const { TechnicianPortalAttendance } = await import('@/screens/portals/technician/TechnicianPortalAttendance')
    renderWithProviders(<TechnicianPortalAttendance />, { role: 'technician' })

    /* 17 present days and 100:00 hours — the server's, though one day is listed. */
    expect(await screen.findByText('17')).toBeInTheDocument()
    expect(screen.getByText('100:00')).toBeInTheDocument()
    expect(screen.getAllByText('Not configured')).toHaveLength(2)
    expect(summary).toHaveBeenCalledWith({ from: '2026-09-01', to: '2026-09-30' })
    /* The day's own worked time, from the server's day row. */
    expect(screen.getByText('7:38')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'This Week' }))
    await waitFor(() => expect(screen.getByText('30:00')).toBeInTheDocument())
  })
})
