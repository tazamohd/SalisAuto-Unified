import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** Document expiry alerts (MM-02) — the dashboard list.
 *
 *  The card reads the server's list and shows what is on it: which document,
 *  whose it is, when it runs out and how many days are left. Three things are
 *  worth a test here:
 *
 *  - a role that may not read the vehicles register sees **nothing**, rather
 *    than an empty list that would read as "nothing is expiring";
 *  - a date that has passed says **so**, rather than showing a negative
 *    number of days;
 *  - the card states the date and the days, and **nothing else** — no rule
 *    about what an expired document permits, because this system does not
 *    know one.
 */

const live = vi.hoisted(() => ({
  api: null as unknown as {
    listAlerts: () => Promise<{
      leadTimes: number[]
      rows: {
        _id: string
        subjectId: string
        subjectKind: string
        kind: string
        subjectLabel: string
        documentId: string
        expiryDate: string
        thresholdDays: number
        daysLeftAtFire: number
        severity: string
        notificationId: string | null
        acknowledgedAt: string | null
      }[]
      truncated: boolean
      bySeverity: { info: number; warning: number; critical: number }
    }>
  } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get documentExpiryApi() {
      return live.api
    },
  }
})

function alert(overrides: Record<string, unknown> = {}) {
  return {
    _id: '01ALERT00000000000000000A',
    _version: 1,
    _createdAt: '2026-06-01T00:00:00.000Z',
    _updatedAt: '2026-06-01T00:00:00.000Z',
    subjectId: '01JVEHICLE0000000000000001',
    subjectKind: 'vehicle',
    kind: 'registration',
    subjectLabel: 'RDA 1234',
    documentId: '01JDOCUMENT000000000000001',
    expiryDate: '2099-01-01',
    thresholdDays: 60,
    daysLeftAtFire: 45,
    severity: 'info',
    notificationId: null,
    acknowledgedAt: null,
    ...overrides,
  }
}

function withAlerts(rows: ReturnType<typeof alert>[], truncated = false) {
  live.api = {
    listAlerts: async () => ({
      leadTimes: [60, 30, 7],
      rows,
      truncated,
      bySeverity: { info: rows.length, warning: 0, critical: 0 },
    }),
  }
}

beforeEach(() => {
  live.api = null
})

describe('ExpiryAlertsCard', () => {
  it('lists what is expiring, with the days left', async () => {
    withAlerts([alert()])
    const { ExpiryAlertsCard } = await import('@/screens/dashboard/ExpiryAlertsCard')
    renderWithProviders(<ExpiryAlertsCard />, { role: 'owner' })

    expect(await screen.findByText('RDA 1234')).toBeInTheDocument()
    expect(screen.getByText(/Registration/)).toBeInTheDocument()
    expect(screen.getByText(/Days Left/)).toBeInTheDocument()
  })

  it('says a past date is expired, rather than showing a negative number of days', async () => {
    withAlerts([alert({ expiryDate: '2020-01-01' })])
    const { ExpiryAlertsCard } = await import('@/screens/dashboard/ExpiryAlertsCard')
    const { container } = renderWithProviders(<ExpiryAlertsCard />, { role: 'owner' })

    expect(await screen.findByText('Expired')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/-\d+ Days Left/)
  })

  it('shows the empty state when nothing is close to expiry', async () => {
    withAlerts([])
    const { ExpiryAlertsCard } = await import('@/screens/dashboard/ExpiryAlertsCard')
    renderWithProviders(<ExpiryAlertsCard />, { role: 'owner' })

    expect(await screen.findByText('No documents close to expiry')).toBeInTheDocument()
  })

  it('shows nothing at all to a role that may not read the vehicles register', async () => {
    withAlerts([alert()])
    const { ExpiryAlertsCard } = await import('@/screens/dashboard/ExpiryAlertsCard')
    const { container } = renderWithProviders(<ExpiryAlertsCard />, { role: 'hr' })

    expect(container.textContent).not.toContain('RDA 1234')
    expect(screen.queryByText('No documents close to expiry')).not.toBeInTheDocument()
  })

  it('states the date and the days, and no rule about what an expiry permits', async () => {
    withAlerts([alert()])
    const { ExpiryAlertsCard } = await import('@/screens/dashboard/ExpiryAlertsCard')
    const { container } = renderWithProviders(<ExpiryAlertsCard />, { role: 'owner' })

    await screen.findByText('RDA 1234')
    expect(container.textContent).toContain('2099-01-01')
    expect(container.textContent).not.toMatch(/illegal|prohibited|must not|not allowed|licence suspended/i)
  })
})
