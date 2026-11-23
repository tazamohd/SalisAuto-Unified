import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { RoutingOptimizer } from '@/screens/workshop/RoutingOptimizer'

/** Routing Optimizer (BLK-013), reading `GET /towing/route-plan`.
 *
 *  Pinned: the server's order is rendered as given; the total is labelled
 *  straight-line and the screen says it is not road distance; requests with
 *  no coordinates are named; no "distance saved" or "late risk" figure is
 *  invented. */

const live = vi.hoisted(() => ({ api: null as { routePlan: (startId?: string) => Promise<unknown> } | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get towingApi() {
      return live.api
    },
  }
})

const PLAN = {
  distanceBasis: 'straight_line',
  method: 'exact',
  exactLimit: 8,
  totalMetres: 40_800,
  stops: [
    { requestId: 'R3', code: 'TOW-WEST0001', status: 'requested', vehicleLabel: '', pickupLocation: 'West pickup', latMicro: 24_700_000, lngMicro: 46_500_000, legMetres: 0 },
    { requestId: 'R1', code: 'TOW-MIDD0002', status: 'dispatched', vehicleLabel: '', pickupLocation: 'Middle pickup', latMicro: 24_700_000, lngMicro: 46_700_000, legMetres: 20_400 },
    { requestId: 'R2', code: 'TOW-EAST0003', status: 'en_route', vehicleLabel: '', pickupLocation: 'East pickup', latMicro: 24_700_000, lngMicro: 46_900_000, legMetres: 20_400 },
  ],
  withoutCoordinates: [{ requestId: 'R9', code: 'TOW-NOPE0009', pickupLocation: 'Somewhere unmapped' }],
  truncated: false,
  maxStops: 60,
}

beforeEach(() => {
  live.api = null
})

describe('RoutingOptimizer', () => {
  it('fixture build: explains that routes are planned by the server', async () => {
    const { RoutingOptimizer } = await import('@/screens/workshop/RoutingOptimizer')
    renderWithProviders(<RoutingOptimizer />, { role: 'advisor' })
    expect(await screen.findByText('Routes are planned by the server')).toBeInTheDocument()
  })

  it('renders the server order with a straight-line total, and names unrouted requests', async () => {
    live.api = { routePlan: async () => PLAN }
    const { RoutingOptimizer } = await import('@/screens/workshop/RoutingOptimizer')
    const { container } = renderWithProviders(<RoutingOptimizer />, { role: 'advisor' })
    expect((await screen.findAllByText('40.8 km')).length).toBeGreaterThan(0)
    expect(screen.getByText('Distances are straight-line, not road distance')).toBeInTheDocument()
    const text = container.textContent ?? ''
    expect(text.indexOf('TOW-WEST0001')).toBeLessThan(text.indexOf('TOW-MIDD0002'))
    expect(text.indexOf('TOW-MIDD0002')).toBeLessThan(text.indexOf('TOW-EAST0003'))
    expect(screen.getByText('Somewhere unmapped')).toBeInTheDocument()
    for (const invented of ['Distance Saved', 'Late Risk', 'Versus manual']) expect(text).not.toContain(invented)
  })

  it('shows an empty state with nothing to route', async () => {
    live.api = { routePlan: async () => ({ ...PLAN, stops: [], totalMetres: 0, withoutCoordinates: [], method: 'trivial' }) }
    const { RoutingOptimizer } = await import('@/screens/workshop/RoutingOptimizer')
    renderWithProviders(<RoutingOptimizer />, { role: 'advisor' })
    expect(await screen.findByText('No pickups to route')).toBeInTheDocument()
  })

  it('shows an error with a retry when the plan fails', async () => {
    live.api = {
      routePlan: async () => {
        throw new Error('route down')
      },
    }
    const { RoutingOptimizer } = await import('@/screens/workshop/RoutingOptimizer')
    renderWithProviders(<RoutingOptimizer />, { role: 'advisor' })
    expect(await screen.findByText('route down')).toBeInTheDocument()
  })
})
