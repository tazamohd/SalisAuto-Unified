import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { TechnicianAppHome } from '@/screens/portals/technician/TechnicianAppHome'
import { TechnicianPortal } from '@/screens/portals/TechnicianPortal'
import { repository, type JobRow } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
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

/** The technician's phone home, `TechnicianPortal.dc.html`.
 *
 *  The board greets the technician with their day. These pin the parts a
 *  build without a live API must still get right: the day's figures come
 *  from the job cards, the current-job card holds the repair-stage job and
 *  opens it rather than acting on it, and the clock-dependent pieces say
 *  honestly that they are not connected instead of drawing the board's
 *  invented "6.5h". */
const SEEDED: JobRow[] = []

function seedJob(row: Record<string, unknown>): void {
  SEEDED.push(...seedFixtureRows(repository.jobs, [row as JobRow]))
}

afterEach(() => {
  removeFixtureRows(repository.jobs, (row) => SEEDED.some((s) => s.id === row.id))
  SEEDED.length = 0
  h.jobTimerApi = null
})

describe('the technician home board', () => {
  it('holds the repair-stage job in the Current Job card, with its rail progress', async () => {
    seedJob({
      id: 'JC-HOME-R1',
      cust: 'Noura Al-Harbi',
      veh: 'Honda Accord 2022',
      svc: 'repair',
      st: 'in_progress',
      pr: 'high',
      stage: 'repair',
    })

    renderWithProviders(<TechnicianAppHome />, { role: 'technician' })

    expect(await screen.findByText('Current Job')).toBeInTheDocument()
    expect(screen.getByText('JC-HOME-R1')).toBeInTheDocument()
    expect(screen.getByText('Noura Al-Harbi')).toBeInTheDocument()
    // Repair sits fourth on the six-step rail — 4/6 of the way round.
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '67')
    // The card opens the job; the stage transition runs on JobDetail, where
    // the server's checks are. No home-screen button moves a stage.
    expect(screen.queryByRole('button', { name: /Complete/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Open job|افتح المهمة/ })).toBeInTheDocument()
  })

  it('lists the assigned-but-not-started jobs under Up Next', async () => {
    seedJob({
      id: 'JC-HOME-Q1',
      cust: 'Sara Al-Mutairi',
      veh: 'Toyota Camry 2022',
      svc: 'maintenance',
      st: 'pending',
      pr: 'medium',
      stage: 'checkin',
    })

    renderWithProviders(<TechnicianAppHome />, { role: 'technician' })

    expect(await screen.findByText('Up Next')).toBeInTheDocument()
    expect(screen.getByText('Sara Al-Mutairi')).toBeInTheDocument()
  })

  it.each(['checkin', 'qc', 'delivery'])('holds the job the timer is on, at the %s stage', async (stage) => {
    const job = { svc: 'repair', st: 'in_progress', pr: 'high' }
    seedJob({ ...job, id: 'JC-HOME-R2', cust: 'Repair Customer', veh: 'Honda Accord 2022', stage: 'repair' })
    seedJob({ ...job, id: 'JC-HOME-T1', cust: 'Timed Customer', veh: 'Kia Cerato 2021', stage })
    h.jobTimerApi = timerOn('JC-HOME-T1')

    renderWithProviders(<TechnicianAppHome />, { role: 'technician' })

    expect(await screen.findByText('JC-HOME-T1')).toBeInTheDocument()
    expect(screen.queryByText('JC-HOME-R2')).not.toBeInTheDocument()
    /* In the card only, never in the queue behind it as well. */
    expect(screen.getAllByText('Timed Customer')).toHaveLength(1)
  })

  it('holds the timed job on the portal home as well', async () => {
    seedJob({ id: 'JC-HOME-T2', cust: 'Timed Customer', veh: 'Kia Cerato 2021', svc: 'repair', st: 'completed', pr: 'high', stage: 'delivery' })
    h.jobTimerApi = timerOn('JC-HOME-T2')
    renderWithProviders(<TechnicianPortal />, { route: '/technician-portal', role: 'technician' })
    await waitFor(() =>
      expect(screen.getByRole('link', { name: /Open Job/ })).toHaveAttribute(
        'href',
        '/technician-portal/job-detail?id=JC-HOME-T2',
      ),
    )
  })

  it('says the clock is not connected instead of drawing the board’s logged hours', async () => {
    renderWithProviders(<TechnicianAppHome />, { role: 'technician' })

    expect(await screen.findByText('Hours Today')).toBeInTheDocument()
    expect(screen.getByText('Not connected')).toBeInTheDocument()
    // No punch exists in a fixture build — the pill is absent, not neutral.
    expect(screen.queryByText('On shift')).not.toBeInTheDocument()
  })
})
