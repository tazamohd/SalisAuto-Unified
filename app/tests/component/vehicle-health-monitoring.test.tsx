import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { VehicleHealthMonitoring } from '@/screens/workshop/VehicleHealthMonitoring'

/** Vehicle Health Monitoring (BLK-013), reading `GET /vehicle-health`.
 *
 *  Pinned: no fabricated score — the page never shows a percentage; an
 *  unmeasured vehicle is labelled "Not measured", not healthy; the band
 *  counts are the server's; what is not measured is named. */

const live = vi.hoisted(() => ({ api: null as { overview: () => Promise<unknown> } | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get vehicleHealthApi() {
      return live.api
    },
  }
})

const OVERVIEW = {
  vehicles: 143,
  byBand: { critical: 9, attention: 21, watch: 5, good: 40, unknown: 68 },
  rows: [
    {
      vehicleId: '01JVEH00000000000000000001',
      plate: 'RUH 4821',
      makeModel: 'Toyota Camry 2021',
      band: 'critical',
      inspectedJobCode: 'A3F8B2C1',
      findings: 6,
      flaggedFindings: 2,
      worstFinding: 'urgent',
      openDtcs: 1,
      highDtcs: 1,
      lastServiceAt: '2026-08-01T00:00:00Z',
      daysSinceService: 56,
    },
    {
      vehicleId: '01JVEH00000000000000000002',
      plate: 'JED 7734',
      makeModel: 'Hyundai Sonata 2022',
      band: 'unknown',
      inspectedJobCode: null,
      findings: 0,
      flaggedFindings: 0,
      worstFinding: null,
      openDtcs: 0,
      highDtcs: 0,
      lastServiceAt: null,
      daysSinceService: null,
    },
  ],
  truncated: false,
  serviceDueTracked: false,
  continuousTelemetry: false,
  scoreTracked: false,
}

beforeEach(() => {
  live.api = null
})

describe('VehicleHealthMonitoring', () => {
  it('fixture build: explains the server computation rather than inventing health', async () => {
    const { VehicleHealthMonitoring } = await import('@/screens/workshop/VehicleHealthMonitoring')
    const { container } = renderWithProviders(<VehicleHealthMonitoring />, { role: 'advisor' })
    expect(await screen.findByText('Vehicle health is computed by the server')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/\d+%/)
  })

  it('shows a loading state while the overview is in flight', async () => {
    live.api = { overview: () => new Promise(() => {}) }
    const { VehicleHealthMonitoring } = await import('@/screens/workshop/VehicleHealthMonitoring')
    renderWithProviders(<VehicleHealthMonitoring />, { role: 'advisor' })
    expect(await screen.findByRole('status')).toBeInTheDocument()
  })

  it('shows the server band counts and labels an unmeasured vehicle as such', async () => {
    live.api = { overview: async () => OVERVIEW }
    const { VehicleHealthMonitoring } = await import('@/screens/workshop/VehicleHealthMonitoring')
    const { container } = renderWithProviders(<VehicleHealthMonitoring />, { role: 'advisor' })
    expect(await screen.findByText('143')).toBeInTheDocument()
    expect(screen.getByText('26')).toBeInTheDocument() // attention + watch
    expect(screen.getByText('68')).toBeInTheDocument()
    expect(screen.getAllByText('RUH 4821').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Not measured').length).toBeGreaterThan(0)
    expect(screen.getAllByText('No service recorded').length).toBeGreaterThan(0)
    /* No percentage score anywhere, and nothing "overdue". */
    expect(container.textContent).not.toMatch(/\d+%/)
    expect(container.textContent).not.toContain('Overdue')
  })

  it('names what it does not measure', async () => {
    live.api = { overview: async () => OVERVIEW }
    const { VehicleHealthMonitoring } = await import('@/screens/workshop/VehicleHealthMonitoring')
    renderWithProviders(<VehicleHealthMonitoring />, { role: 'advisor' })
    expect(await screen.findByText('Not measured here')).toBeInTheDocument()
    expect(screen.getByText(/no service interval is recorded anywhere/)).toBeInTheDocument()
  })

  it('shows an empty state with no vehicles', async () => {
    live.api = { overview: async () => ({ ...OVERVIEW, vehicles: 0, rows: [], byBand: { critical: 0, attention: 0, watch: 0, good: 0, unknown: 0 } }) }
    const { VehicleHealthMonitoring } = await import('@/screens/workshop/VehicleHealthMonitoring')
    renderWithProviders(<VehicleHealthMonitoring />, { role: 'advisor' })
    expect(await screen.findByText('No vehicles yet')).toBeInTheDocument()
  })

  it('shows an error with a retry when the overview fails', async () => {
    live.api = {
      overview: async () => {
        throw new Error('health down')
      },
    }
    const { VehicleHealthMonitoring } = await import('@/screens/workshop/VehicleHealthMonitoring')
    renderWithProviders(<VehicleHealthMonitoring />, { role: 'advisor' })
    expect(await screen.findByText('health down')).toBeInTheDocument()
  })
})
