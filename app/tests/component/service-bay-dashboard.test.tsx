import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, RepositoryError, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { ServiceBayDashboard } from '@/screens/workshop-ops/ServiceBayDashboard'

/** Service Bay Dashboard (BLK-013 wave 2 · pack AC). Was a zero-stat kit; now
 *  bays are `serviceBays` and occupancy comes from `GET /workshop/bays/board`,
 *  derived server-side from the live job cards.
 *
 *  The cases that matter most: occupancy is never guessed on a build that
 *  cannot derive it (a bay is not "Free" just because the browser saw no job),
 *  the totals are the server's and not a count of the cards on screen, and
 *  time-in-bay is named as unmeasured rather than shown as a number. */

const live = vi.hoisted(() => ({ api: null as Record<string, unknown> | null }))

vi.mock('@/screens/workshop-ops/ops-api', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/screens/workshop-ops/ops-api')>()
  return {
    ...mod,
    get opsApi() {
      return live.api
    },
  }
})

/** Rows are arranged through the test-only `seedFixtureRows` side door — the
 *  fixture collections refuse every write. */
function seed(key: CollectionKey, row: Record<string, unknown>) {
  seedFixtureRows(
    (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>)[key],
    [row],
  )
}

const BOARD = {
  bays: [
    {
      id: '01JBAY00000000000000000001',
      code: 'B1',
      name: 'Lift One',
      nameAr: null,
      kind: 'lift',
      status: 'active',
      occupancy: 'occupied',
      blockedReason: null,
      blockedSince: null,
      job: { id: '01JJOB00000000000000000001', code: 'A3F8B2C1', vehicle: 'Toyota Camry · RUH 4821', customer: 'Ahmed', stage: 'repair', since: null, service: 'Brake check', expectedMinutes: 270, workedMinutes: 235, timerRunning: true, holds: [] as string[] },
      technician: { id: '01JTECH0000000000000000001', name: 'Saeed Al-Zahrani' },
      nextBooking: null,
    },
    {
      id: '01JBAY00000000000000000002',
      code: 'B2',
      name: 'Alignment Pit',
      nameAr: null,
      kind: 'alignment',
      status: 'blocked',
      occupancy: 'blocked',
      blockedReason: 'Laser head recalibration',
      blockedSince: '2026-09-20T08:00:00.000Z',
      job: null,
      technician: null,
      nextBooking: null,
    },
  ],
  totals: { bays: 14, free: 9, occupied: 3, blocked: 2, unknown: 0 },
  occupancyComplete: true,
  bayTimeTracked: false,
}

const PERSON = {
  id: '01JTECH0000000000000000001',
  name: 'Saeed Al-Zahrani',
  specialty: 'Brakes',
  activeJobs: 1,
  state: 'working',
  currentJob: { id: '01JJOB00000000000000000001', code: 'A3F8B2C1', vehicle: 'Toyota Camry · RUH 4821', workedMinutes: 235 },
  bay: { code: 'B1', jobCode: 'A3F8B2C1', vehicle: 'Toyota Camry · RUH 4821' },
  efficiencyBps: 8800,
  needsCorrection: false,
}
const TECHS = {
  asOf: '2026-12-25T10:40:00.000Z',
  timeZone: 'Asia/Riyadh',
  weekStart: '2026-12-20',
  technicians: [PERSON],
  totals: {
    technicians: 6,
    onShift: 5,
    onBreak: 1,
    onLeave: 1,
    needsCorrection: 0,
    today: { jobMinutes: 85, clockedMinutes: 255, utilisationBps: 3333 },
    week: { billedMinutes: 90, clockedMinutes: 555, billedJobs: 2, billedJobsWithoutDuration: 1, billedToClockedBps: 1622 },
  },
}
const WAITING = {
  total: 73,
  late: 2,
  complete: true,
  jobs: [
    {
      id: '01JJOB00000000000000000002', code: 'B4C1D2E3', customer: 'Hind Al-Qarni', vehicle: 'Toyota RAV4 · RUH 1188', service: 'Brake check',
      stage: 'checkin', expectedMinutes: null, bookedStartAt: null, promisedAt: null, waitingSince: '2026-12-25T10:00:00.000Z', lateMinutes: 12,
    },
  ],
}
const serve = (over: Record<string, unknown> = {}) => ({
  bayBoard: async () => BOARD,
  technicianBoard: async () => TECHS,
  unassignedJobs: async () => WAITING,
  ...over,
})

beforeEach(() => {
  live.api = null
})

describe('ServiceBayDashboard', () => {
  it('fixture build: shows an honest empty state and says the totals need the server', async () => {
    const { ServiceBayDashboard } = await import('@/screens/workshop-ops/ServiceBayDashboard')
    const { container } = renderWithProviders(<ServiceBayDashboard />, { role: 'manager' })
    expect(await screen.findByText('No service bays yet')).toBeInTheDocument()
    expect(document.querySelector('[data-endpoint="workshop/bays/board"]')).not.toBeNull()
    expect(screen.queryByText('workshop/bays/board')).toBeNull()
    expect(container.textContent).not.toContain('Occupied')
  })

  it('fixture build: lists a real bay without guessing that it is free', async () => {
    seed('serviceBays', { code: 'B9', name: 'Wash Bay', kind: 'wash', status: 'active', blockedReason: null, blockedSince: null })
    const { ServiceBayDashboard } = await import('@/screens/workshop-ops/ServiceBayDashboard')
    renderWithProviders(<ServiceBayDashboard />, { role: 'manager' })
    expect(await screen.findByText('Wash Bay')).toBeInTheDocument()
    expect(screen.getByText('Not visible to you')).toBeInTheDocument()
    expect(screen.queryByText('Free')).not.toBeInTheDocument()
  })

  it('live build: shows the server totals and who is in which bay', async () => {
    live.api = serve()
    const { ServiceBayDashboard } = await import('@/screens/workshop-ops/ServiceBayDashboard')
    renderWithProviders(<ServiceBayDashboard />, { role: 'manager' })
    /* 14 bays on the server though only two cards are on screen. */
    expect(await screen.findByText('14')).toBeInTheDocument()
    /* The job code is on the bay card and, beside its technician, on the technicians panel. */
    expect(screen.getAllByText('A3F8B2C1').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Saeed Al-Zahrani/).length).toBeGreaterThan(0)
    expect(screen.getByText('Laser head recalibration')).toBeInTheDocument()
    expect(document.querySelector('[data-endpoint="workshop/bays/board"]')).toBeNull()
  })

  it('names time-in-bay as unmeasured and a partial view as such', async () => {
    live.api = serve({ bayBoard: async () => ({ ...BOARD, occupancyComplete: false }) })
    const { ServiceBayDashboard } = await import('@/screens/workshop-ops/ServiceBayDashboard')
    const { container } = renderWithProviders(<ServiceBayDashboard />, { role: 'technician' })
    expect(await screen.findByText(/You see only the job cards assigned to you/)).toBeInTheDocument()
    expect(screen.getByText(/Time in bay is not measured/)).toBeInTheDocument()
    for (const fabricated of ['Avg', 'min in bay', 'Utilization']) expect(container.textContent).not.toContain(fabricated)
  })

  it.each([['advisor', true], ['technician', false]] as const)('offers the %s the car moves: %s', async (role, offered) => {
    live.api = serve()
    renderWithProviders(<ServiceBayDashboard />, { role })
    expect(await screen.findByText('Laser head recalibration')).toBeInTheDocument()
    for (const name of [/Move Car Into Bay/, /Take Car Out/]) {
      expect(screen.queryAllByRole('button', { name }).length > 0, String(name)).toBe(offered)
    }
  })

  it('shows the loading state while the board is read, and the error state when it fails', async () => {
    live.api = serve({ bayBoard: () => new Promise(() => {}) })
    const { ServiceBayDashboard } = await import('@/screens/workshop-ops/ServiceBayDashboard')
    const first = renderWithProviders(<ServiceBayDashboard />, { role: 'manager' })
    expect(await screen.findByText('Loading bays...')).toBeInTheDocument()
    first.unmount()

    live.api = serve({ bayBoard: async () => Promise.reject(new RepositoryError('internal', 'Board unavailable')) })
    renderWithProviders(<ServiceBayDashboard />, { role: 'manager' })
    expect(await screen.findByText('Board unavailable')).toBeInTheDocument()
  })

  const tile = (name: string) => screen.findByRole('group', { name })

  it('draws the server’s shift, utilisation and billing figures, and the count of every waiting job', async () => {
    live.api = serve()
    renderWithProviders(<ServiceBayDashboard />, { role: 'manager' })
    expect(await tile('On shift')).toHaveTextContent('5 / 6')
    expect(await tile('On shift')).toHaveTextContent('1 on leave · 1 on break')
    expect(await tile('Utilisation today')).toHaveTextContent('33%')
    expect(await tile('Utilisation today')).toHaveTextContent('1:25 / 4:15 hours on jobs')
    expect(await tile('Billed ÷ clocked')).toHaveTextContent('16%')
    /* A sale with no expected duration is said, not hidden in the ratio. */
    expect(await tile('Billed ÷ clocked')).toHaveTextContent('1 billed with no expected duration')
    expect(await tile('Unassigned jobs')).toHaveTextContent('73')
    expect(await tile('Unassigned jobs')).toHaveTextContent('2 overdue')
    expect(screen.getByText('Showing the most urgent 1 of 73')).toBeInTheDocument()
  })

  it('prints a dash, never 0%, for a ratio with nothing to divide by', async () => {
    const none = { ...TECHS.totals, onShift: 0, today: { jobMinutes: 0, clockedMinutes: 0, utilisationBps: null } }
    live.api = serve({ technicianBoard: async () => ({ ...TECHS, totals: none }) })
    renderWithProviders(<ServiceBayDashboard />, { role: 'manager' })
    expect(await tile('Utilisation today')).toHaveTextContent('—')
    expect(await tile('Utilisation today')).toHaveTextContent('Nobody has clocked in today')
  })

  it('gives a reader without attendance the bays instead, and says no one’s state', async () => {
    const row = { ...PERSON, state: null, currentJob: null, efficiencyBps: null }
    live.api = serve({ technicianBoard: async () => ({ ...TECHS, technicians: [row], totals: null }) })
    renderWithProviders(<ServiceBayDashboard />, { role: 'advisor' })
    expect(await screen.findByText('In a bay')).toBeInTheDocument()
    expect(await tile('Bays')).toHaveTextContent('14')
    expect(screen.queryByRole('group', { name: 'On shift' })).toBeNull()
    expect(screen.queryByText('Working now')).toBeNull()
    expect(screen.queryByText(/Efficiency/)).toBeNull()
  })

  it('shows no job status for a colleague whose job cards the reader may not see', async () => {
    const row = { ...PERSON, state: null, currentJob: null, bay: null, efficiencyBps: null, activeJobs: null }
    live.api = serve({ technicianBoard: async () => ({ ...TECHS, technicians: [row], totals: null }) })
    const { ServiceBayDashboard } = await import('@/screens/workshop-ops/ServiceBayDashboard')
    renderWithProviders(<ServiceBayDashboard />, { role: 'technician' })
    expect(await screen.findByText('Brakes')).toBeInTheDocument()
    expect(screen.queryByText('No active job')).toBeNull()
    expect(screen.queryByText('Has jobs')).toBeNull()
  })

  it('shows each technician’s state, the time on the job and their efficiency', async () => {
    const forgot = { ...PERSON, id: 'T2', name: 'Nawaf Al-Harbi', state: 'off', currentJob: null, bay: null, efficiencyBps: null, needsCorrection: true }
    live.api = serve({ technicianBoard: async () => ({ ...TECHS, technicians: [PERSON, forgot] }) })
    renderWithProviders(<ServiceBayDashboard />, { role: 'manager' })
    const worker = await screen.findByRole('link', { name: /Saeed Al-Zahrani/ })
    expect(worker).toHaveTextContent('Working now')
    expect(worker).toHaveTextContent('Time on this job 3:55')
    expect(worker).toHaveTextContent('Efficiency 88%')
    const off = screen.getByRole('link', { name: /Nawaf Al-Harbi/ })
    expect(off).toHaveTextContent('Off shift')
    expect(off).toHaveTextContent('The last shift has no clock-out')
  })

  it('draws worked against expected time, a job over it, and one waiting for parts', async () => {
    const [busy] = BOARD.bays
    const over = { ...busy!, id: 'b-over', code: 'B3', job: { ...busy!.job!, workedMinutes: 300 } }
    const held = { ...busy!, id: 'b-held', code: 'B4', job: { ...busy!.job!, workedMinutes: null, holds: ['parts'] } }
    const free = { ...BOARD.bays[1]!, id: 'b-free', code: 'B5', status: 'active', occupancy: 'free', nextBooking: { startMinute: 945, vehicle: 'GMC Yukon', customer: 'Layla' } }
    live.api = serve({ bayBoard: async () => ({ ...BOARD, bays: [busy, over, held, free] }) })
    renderWithProviders(<ServiceBayDashboard />, { role: 'manager' })
    await screen.findByText('B1')
    const card = (code: string) => document.querySelector(`[data-bay="${code}"]`)!
    expect(card('B1')).toHaveTextContent('3:55 / 4:30 hours worked')
    expect(card('B1')).not.toHaveTextContent('Over the expected duration')
    expect(card('B3')).toHaveTextContent('Over the expected duration')
    expect(card('B4')).toHaveTextContent('Waiting for parts')
    expect(card('B4')).not.toHaveTextContent('hours worked')
    expect(card('B5')).toHaveTextContent('Next: 3:45 PM · Layla · GMC Yukon')
    expect(screen.getByRole('heading', { name: /Bays/ })).toHaveTextContent('3 occupied out of 14')
  })

  it('says a free bay has no more bookings only to a reader who sees the bookings', async () => {
    const free = { ...BOARD.bays[1]!, id: 'b-free', code: 'B5', status: 'active', occupancy: 'free' }
    live.api = serve({ bayBoard: async () => ({ ...BOARD, bays: [free] }) })
    const first = renderWithProviders(<ServiceBayDashboard />, { role: 'manager' })
    expect(await screen.findByText('No more bookings here today')).toBeInTheDocument()
    first.unmount()
    live.api = serve({ bayBoard: async () => ({ ...BOARD, bays: [free], occupancyComplete: false }) })
    renderWithProviders(<ServiceBayDashboard />, { role: 'technician' })
    await screen.findByText('B5')
    expect(screen.queryByText('No more bookings here today')).toBeNull()
  })

  it('tells a technician that unassigned jobs are not theirs to see, instead of “every job has one”', async () => {
    live.api = serve({ unassignedJobs: async () => ({ total: 0, late: 0, jobs: [], complete: false }) })
    renderWithProviders(<ServiceBayDashboard />, { role: 'technician' })
    expect(await screen.findByText(/jobs with no technician are not listed here/)).toBeInTheDocument()
    expect(screen.queryByText('Every job has a technician')).toBeNull()
    expect(screen.queryByRole('group', { name: 'Unassigned jobs' })).toBeNull()
  })

  it('opens the assignment for one job at a time, and only for a role that may edit job cards', async () => {
    live.api = serve()
    const first = renderWithProviders(<ServiceBayDashboard />, { role: 'manager' })
    expect(await screen.findByRole('button', { name: /Assign technician · B4C1D2E3/ })).toBeInTheDocument()
    expect(screen.getByText('Overdue by 12 min')).toBeInTheDocument()
    first.unmount()
    renderWithProviders(<ServiceBayDashboard />, { role: 'frontdesk' })
    await screen.findByText('Hind Al-Qarni')
    expect(screen.queryByRole('button', { name: /Assign technician/ })).toBeNull()
  })
})
