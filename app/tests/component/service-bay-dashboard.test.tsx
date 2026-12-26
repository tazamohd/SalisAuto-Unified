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
      job: { id: '01JJOB00000000000000000001', code: 'A3F8B2C1', vehicle: 'Toyota Camry · RUH 4821', customer: 'Ahmed', stage: 'repair', since: null },
      technician: { id: '01JTECH0000000000000000001', name: 'Saeed Al-Zahrani' },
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
    },
  ],
  totals: { bays: 14, free: 9, occupied: 3, blocked: 2, unknown: 0 },
  occupancyComplete: true,
  bayTimeTracked: false,
}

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
    live.api = { bayBoard: async () => BOARD }
    const { ServiceBayDashboard } = await import('@/screens/workshop-ops/ServiceBayDashboard')
    renderWithProviders(<ServiceBayDashboard />, { role: 'manager' })
    /* 14 bays on the server though only two cards are on screen. */
    expect(await screen.findByText('14')).toBeInTheDocument()
    /* The job code is on the bay card and, beside its technician, on the technicians panel. */
    expect(screen.getAllByText('A3F8B2C1').length).toBeGreaterThan(0)
    /* On their bay card, and in the technicians panel now that the demo directory lists them. */
    expect(screen.getAllByText(/Saeed Al-Zahrani/).length).toBeGreaterThan(0)
    expect(screen.getByText('Laser head recalibration')).toBeInTheDocument()
    expect(document.querySelector('[data-endpoint="workshop/bays/board"]')).toBeNull()
  })

  it('names time-in-bay as unmeasured and a partial view as such', async () => {
    live.api = { bayBoard: async () => ({ ...BOARD, occupancyComplete: false }) }
    const { ServiceBayDashboard } = await import('@/screens/workshop-ops/ServiceBayDashboard')
    const { container } = renderWithProviders(<ServiceBayDashboard />, { role: 'technician' })
    expect(await screen.findByText(/You see only the job cards assigned to you/)).toBeInTheDocument()
    expect(screen.getByText(/Time in bay is not measured/)).toBeInTheDocument()
    for (const fabricated of ['Avg', 'min in bay', 'Utilization']) expect(container.textContent).not.toContain(fabricated)
  })

  it('shows the loading state while the board is read, and the error state when it fails', async () => {
    live.api = { bayBoard: () => new Promise(() => {}) }
    const { ServiceBayDashboard } = await import('@/screens/workshop-ops/ServiceBayDashboard')
    const first = renderWithProviders(<ServiceBayDashboard />, { role: 'manager' })
    expect(await screen.findByText('Loading bays...')).toBeInTheDocument()
    first.unmount()

    live.api = { bayBoard: async () => Promise.reject(new RepositoryError('internal', 'Board unavailable')) }
    renderWithProviders(<ServiceBayDashboard />, { role: 'manager' })
    expect(await screen.findByText('Board unavailable')).toBeInTheDocument()
  })
})
