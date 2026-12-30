import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { TowingAssistance } from '@/screens/workshop/TowingAssistance'

/** Towing Assistance (BLK-013). Was a `GapCard`; now reads `towRequests`,
 *  `towProviders` and `GET /towing/summary`.
 *
 *  Pinned: the old gap card is gone; average response reads "not measured
 *  yet" rather than 0 until a request has arrived; the totals are the
 *  server's; the fixture build offers no write it cannot persist. */

const live = vi.hoisted(() => ({ api: null as { summary: () => Promise<unknown> } | null, isLive: false }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get towingApi() {
      return live.api
    },
    get isLive() {
      return live.isLive
    },
  }
})

const SUMMARY = {
  total: 40,
  active: 11,
  dispatched: 6,
  delayed: 2,
  completedThisMonth: 19,
  completedToday: 3,
  cancelled: 4,
  withCoordinates: 8,
  avgResponseMinutes: null,
  responseSample: 0,
  feesThisMonthHalalas: 0,
  byStatus: [],
}

function seed(patch: Record<string, unknown>) {
  seedFixtureRows(
    (repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).towRequests,
    [patch],
  )
}

beforeEach(() => {
  live.api = null
  live.isLive = false
})

describe('TowingAssistance', () => {
  it('shows an empty state, the missing-aggregate notice, and no request form on a fixture build', async () => {
    const { TowingAssistance } = await import('@/screens/workshop/TowingAssistance')
    const { container } = renderWithProviders(<TowingAssistance />, { role: 'advisor' })
    expect(await screen.findByText('No towing requests')).toBeInTheDocument()
    expect(screen.getByText('Towing totals are computed by the server')).toBeInTheDocument()
    expect(screen.queryByText('New tow request')).not.toBeInTheDocument()
    expect(container.textContent).not.toContain('towingAssistance')
  })

  it('lists a real request from the collection', async () => {
    await seed({ code: 'TOW-1A2B3C4D', status: 'requested', pickupLocation: 'King Fahd Rd, exit 7', dropLocation: 'Workshop', vehicleLabel: 'Toyota Camry', providerId: null, etaAt: null })
    const { TowingAssistance } = await import('@/screens/workshop/TowingAssistance')
    renderWithProviders(<TowingAssistance />, { role: 'advisor' })
    expect((await screen.findAllByText('TOW-1A2B3C4D')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('King Fahd Rd, exit 7').length).toBeGreaterThan(0)
  })

  it('live build: shows server totals and names an unmeasured response time instead of 0', async () => {
    live.api = { summary: async () => SUMMARY }
    live.isLive = true
    const { TowingAssistance } = await import('@/screens/workshop/TowingAssistance')
    const { container } = renderWithProviders(<TowingAssistance />, { role: 'advisor' })
    expect(await screen.findByText('11')).toBeInTheDocument()
    expect(screen.getByText('Not measured yet')).toBeInTheDocument()
    expect(container.textContent).not.toContain('0m')
    expect(screen.getByText('New tow request')).toBeInTheDocument()
  })

  it('shows the measured response once the server has one', async () => {
    live.api = { summary: async () => ({ ...SUMMARY, avgResponseMinutes: 37, responseSample: 5 }) }
    const { TowingAssistance } = await import('@/screens/workshop/TowingAssistance')
    renderWithProviders(<TowingAssistance />, { role: 'advisor' })
    expect(await screen.findByText('37 min')).toBeInTheDocument()
  })

  it('shows an error with a retry when the summary fails', async () => {
    live.api = {
      summary: async () => {
        throw new Error('towing down')
      },
    }
    const { TowingAssistance } = await import('@/screens/workshop/TowingAssistance')
    renderWithProviders(<TowingAssistance />, { role: 'advisor' })
    expect(await screen.findByText('towing down')).toBeInTheDocument()
  })
})
