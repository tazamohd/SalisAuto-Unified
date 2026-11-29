import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from './helpers/render'

/** Live audit — the HR row: technician clock-ins were stored against
 *  technicians (`time_clock_entries`) and never reached any HR view, while
 *  timesheets were keyed by employee. The Timesheets screen now shows the
 *  server's `GET /hr/reports/technician-clock`, which joins the punches to the
 *  staff directory through the login both carry, and *counts* the punches no
 *  employee record could be matched to rather than dropping them silently.
 */

const report = vi.hoisted(() => vi.fn())

const rows = vi.hoisted(() => ({ timesheets: [] }) as Record<string, Record<string, unknown>[]>)

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true }
})

vi.mock('@/screens/hr/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/hr/api')>()
  return { ...actual, technicianClockReport: report }
})

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return {
    ...actual,
    useCollection: (key: string) => ({
      data: rows[key] ?? [],
      isLoading: false,
      isError: false,
      error: null,
      refetch: () => undefined,
    }),
  }
})

const { Timesheets } = await import('@/screens/hr/Timesheets')

function clockRow(over: Record<string, unknown> = {}) {
  return {
    entryId: '01ENTRY0001',
    employeeId: '01EMP0001',
    employeeName: 'Yousef Al-Otaibi',
    technicianName: 'Yousef Al-Otaibi',
    workDate: '2026-11-28',
    clockIn: '08:03',
    clockOut: '17:11',
    minutes: 488,
    status: 'closed' as const,
    ...over,
  }
}

beforeEach(() => {
  rows.timesheets = []
  report.mockResolvedValue({
    windowDays: 31,
    timeZone: 'Asia/Riyadh',
    rows: [clockRow(), clockRow({ entryId: '01ENTRY0002', workDate: '2026-11-29', clockIn: '08:00', clockOut: null, minutes: 0, status: 'open' })],
    unlinkedEntries: 2,
  })
})

afterEach(() => vi.clearAllMocks())

describe('technician clock records on the Timesheets screen', () => {
  it('shows the punches attributed to employees, with worked hours only once closed', async () => {
    renderScreen(Timesheets, { role: 'hr' })
    expect(await screen.findByText('Technician clock records')).toBeInTheDocument()
    /* The report resolves async — wait for a row to land, then read the rest. */
    expect((await screen.findAllByText('Yousef Al-Otaibi')).length).toBeGreaterThan(0)
    expect(screen.getByText('08:03')).toBeInTheDocument()
    expect(screen.getByText('17:11')).toBeInTheDocument()
    // 488 minutes, closed → 8.13 hours; the open shift shows no figure yet.
    expect(screen.getByText('8.13')).toBeInTheDocument()
  })

  it('counts the punches no employee record carries instead of dropping them silently', async () => {
    renderScreen(Timesheets, { role: 'hr' })
    expect(
      await screen.findByText(
        'punches in this window belong to logins no employee record carries. Link the account on the staff directory to attribute them.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('2')).toBeInTheDocument()
  })

  it('says so when no linked technician has punched in the window', async () => {
    report.mockResolvedValue({ windowDays: 31, timeZone: 'Asia/Riyadh', rows: [], unlinkedEntries: 0 })
    renderScreen(Timesheets, { role: 'hr' })
    expect(await screen.findByText('No linked technician has punched the clock in this window.')).toBeInTheDocument()
    expect(
      screen.queryByText(
        'punches in this window belong to logins no employee record carries. Link the account on the staff directory to attribute them.',
      ),
    ).not.toBeInTheDocument()
  })
})
