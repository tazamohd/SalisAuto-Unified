import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { TechnicianShell } from '@/components/shell/TechnicianShell'
import { surfaceFor } from '@/components/shell/PortalShell'
import { renderWithProviders } from '../helpers/render'

const h = vi.hoisted(() => ({ jobTimerApi: null as { current: () => Promise<unknown> } | null }))
vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    get jobTimerApi() {
      return h.jobTimerApi
    },
  }
})

const timerOn = (jobCode: string) => ({
  current: async () => ({
    serverNow: new Date().toISOString(),
    linked: true,
    technician: null,
    entry: { jobCardId: `id-${jobCode}`, jobCode, startedAt: new Date(Date.now() - 65.5 * 60_000).toISOString(), status: 'running', pausedMinutes: 0 },
    activePause: null,
    settings: { requireOpenShift: false, configured: true },
  }),
})

afterEach(() => {
  h.jobTimerApi = null
})

/** 4.3.3 (RT5) — the technician stays in one shell.
 *
 *  Two of the technician's screens are workshop screens — the schedule and the
 *  knowledge base — and they used to draw the operational shell, so the
 *  technician's chrome changed shape every time they opened one. The shell is
 *  role-aware because the route cannot decide: the same schedule is a
 *  technician screen for the technician and a workshop screen for the advisor
 *  who plans the week. */
function mount(role: 'technician' | 'manager') {
  return renderWithProviders(
    <Routes>
      <Route path="*" element={<TechnicianShell><p>screen body</p></TechnicianShell>} />
    </Routes>,
    { route: '/technician-schedule', role },
  )
}

describe("the technician's chrome", () => {
  it('is the portal chrome on the workshop screens the technician opens', () => {
    mount('technician')

    expect(screen.getAllByRole('navigation', { name: 'Technician Portal' }).length).toBeGreaterThan(0)
    expect(screen.getByText('screen body')).toBeInTheDocument()
  })

  it('leaves another role the operational shell', () => {
    mount('manager')

    expect(screen.queryByRole('navigation', { name: 'Technician Portal' })).toBeNull()
    expect(screen.getByText('screen body')).toBeInTheDocument()
  })
})

describe('the technician surface', () => {
  it('claims the two workshop screens the technician opens', () => {
    expect(surfaceFor('/technician-schedule', 'technician').title).toBe('Technician Portal')
    expect(surfaceFor('/technician-kb', 'technician').title).toBe('Technician Portal')
  })

  it("is the technician's own chrome on any other screen they may open", () => {
    /* The health-check report is mapped to `jobcards`, so the technician may
     * open it — and the customer portal's chrome had nothing in it for them,
     * because every destination in that surface was filtered away. */
    expect(surfaceFor('/customer-portal/health-check-report', 'technician').title).toBe('Technician Portal')
    expect(surfaceFor('/customer-portal/health-check-report').title).toBe('Customer Portal')
  })

  it('leaves every other role the surface the route belongs to', () => {
    expect(surfaceFor('/technician-portal-my-jobs').title).toBe('Technician Portal')
    expect(surfaceFor('/client-portal-invoices').title).toBe('Customer Portal')
  })
})

describe('the running timer', () => {
  it('is named on every technician page, with a link to its job', async () => {
    h.jobTimerApi = timerOn('JC-77')
    mount('technician')

    const banner = await screen.findByRole('region', { name: 'Running job timer' })
    expect(banner).toHaveTextContent('Running')
    expect(banner).toHaveTextContent('1:05')
    expect(within(banner).getByRole('link', { name: /JC-77/ })).toHaveAttribute(
      'href',
      '/technician-portal/job-detail?id=JC-77',
    )
    expect(within(banner).getByRole('link', { name: 'Open the job timer' })).toHaveAttribute(
      'href',
      '/technician-portal-job-timer',
    )
  })

  it('is absent when nothing runs, and never asked for by another role', async () => {
    const current = vi.fn(async () => ({ serverNow: new Date().toISOString(), entry: null, activePause: null }))
    h.jobTimerApi = { current }
    const { unmount } = mount('technician')
    await waitFor(() => expect(current).toHaveBeenCalled())
    expect(screen.queryByRole('region', { name: 'Running job timer' })).toBeNull()
    unmount()

    current.mockClear()
    mount('manager')
    expect(current).not.toHaveBeenCalled()
  })
})
