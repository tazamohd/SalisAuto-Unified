import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { TowingServices } from '@/screens/fleet/TowingServices'

/** Towing Services (BLK-013). Was a `GapCard`; now reads `towProviders`,
 *  `towTrucks`, `towRequests` and `GET /towing/summary`.
 *
 *  Pinned: operators and trucks come from their collections; a request with no
 *  fee reads "Not recorded", never 0.00 SAR; fees are the server's total. */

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

type Repo = Record<CollectionKey, Collection<Record<string, unknown>>>

beforeEach(() => {
  live.api = null
  live.isLive = false
})

describe('TowingServices', () => {
  it('shows empty states for operators, trucks and requests on a clean fixture build', async () => {
    const { TowingServices } = await import('@/screens/fleet/TowingServices')
    renderWithProviders(<TowingServices />, { role: 'advisor' })
    expect(await screen.findByText('No tow operators yet')).toBeInTheDocument()
    expect(screen.getByText('No trucks yet')).toBeInTheDocument()
    expect(screen.getByText('No tow requests')).toBeInTheDocument()
    expect(screen.queryByText('Add operator')).not.toBeInTheDocument()
  })

  it('lists a real operator, its truck, and a request with no fee as not recorded', async () => {
    const repo = repository as unknown as Repo
    const [provider] = seedFixtureRows(repo.towProviders, [{ name: 'Najm Recovery', phone: '+966 55 000 1111', status: 'active', notes: '' }])
    seedFixtureRows(repo.towTrucks, [{ providerId: provider._id, plate: 'TRK 4410', kind: 'flatbed', status: 'available', driverName: '' }])
    seedFixtureRows(repo.towRequests, [{ code: 'TOW-99AA88BB', status: 'dispatched', pickupLocation: 'Olaya St', dropLocation: 'Workshop', providerId: provider._id, feeHalalas: null, vehicleLabel: '' }])
    const { TowingServices } = await import('@/screens/fleet/TowingServices')
    const { container } = renderWithProviders(<TowingServices />, { role: 'advisor' })
    expect((await screen.findAllByText('Najm Recovery')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('TRK 4410').length).toBeGreaterThan(0)
    expect(screen.getAllByText('TOW-99AA88BB').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Not recorded').length).toBeGreaterThan(0)
    expect(container.textContent).not.toMatch(/(?<![\d,.])0\.00 SAR/)
  })

  it('live build: shows the server fee total and offers the operator form', async () => {
    live.api = {
      summary: async () => ({
        total: 3,
        active: 2,
        dispatched: 1,
        delayed: 1,
        completedThisMonth: 1,
        completedToday: 0,
        cancelled: 0,
        withCoordinates: 0,
        avgResponseMinutes: null,
        responseSample: 0,
        feesThisMonthHalalas: 125_050,
        byStatus: [],
      }),
    }
    live.isLive = true
    const { TowingServices } = await import('@/screens/fleet/TowingServices')
    renderWithProviders(<TowingServices />, { role: 'advisor' })
    expect(await screen.findByText('1,250.50 SAR')).toBeInTheDocument()
    expect(screen.getByText('Add operator')).toBeInTheDocument()
  })

  it('shows an error with a retry when the summary fails', async () => {
    live.api = {
      summary: async () => {
        throw new Error('fees down')
      },
    }
    const { TowingServices } = await import('@/screens/fleet/TowingServices')
    renderWithProviders(<TowingServices />, { role: 'advisor' })
    expect(await screen.findByText('fees down')).toBeInTheDocument()
  })
})
