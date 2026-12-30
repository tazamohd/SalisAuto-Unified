import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, RepositoryError, type Collection, type CollectionKey } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { TireManagement } from '@/screens/workshop-ops/TireManagement'

/** Tire Management (BLK-013 wave 2 · pack AC). Tyre sets and tyres are real
 *  collections; tread is recorded in integer tenths of a millimetre; totals —
 *  including tyres below the 1.6 mm limit — come from
 *  `GET /vehicles/tyres/summary`. Rotation schedules are not recorded, so no
 *  "due for rotation" figure may appear. */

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

beforeEach(() => {
  live.api = null
})

describe('TireManagement', () => {
  it('fixture build: the Tire Sets section with an honest empty state, and no rotation figure', async () => {
    const { TireManagement } = await import('@/screens/workshop-ops/TireManagement')
    const { container } = renderWithProviders(<TireManagement />, { role: 'advisor' })
    expect(await screen.findByText('No tyre sets recorded yet')).toBeInTheDocument()
    expect(screen.getByText('Tire Sets')).toBeInTheDocument()
    expect(screen.getByText(/Rotation schedules are not recorded/)).toBeInTheDocument()
    expect(container.textContent).not.toContain('Due for Rotation')
  })

  it('lists a real tyre set', async () => {
    seed('tyreSets', { vehicleId: 'v1', vehicleLabel: 'Toyota Land Cruiser · RUH 2020', label: 'Winter set', season: 'winter', status: 'stored', notes: null })
    const { TireManagement } = await import('@/screens/workshop-ops/TireManagement')
    renderWithProviders(<TireManagement />, { role: 'advisor' })
    expect((await screen.findAllByText('Winter set')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('In storage').length).toBeGreaterThan(0)
  })

  it('live build: the tiles are the server’s counts, including the below-limit tyres', async () => {
    live.api = {
      tyreSummary: async () => ({
        sets: 88,
        setsByStatus: [],
        tyres: 352,
        measured: 300,
        neverMeasured: 52,
        belowLegalMinimum: 7,
        legalMinimumTenthsMm: 16,
        measurements: 1200,
      }),
    }
    const { TireManagement } = await import('@/screens/workshop-ops/TireManagement')
    renderWithProviders(<TireManagement />, { role: 'advisor' })
    expect(await screen.findByText('88')).toBeInTheDocument()
    expect(screen.getByText('352')).toBeInTheDocument()
    expect(screen.getByText('7')).toBeInTheDocument()
  })

  it('reads a typed depth as integer tenths, never as a float', async () => {
    const { tenthsFrom } = await import('@/screens/workshop-ops/TireManagement')
    expect(tenthsFrom('7.2')).toBe(72)
    expect(tenthsFrom('8')).toBe(80)
    expect(tenthsFrom('1,6')).toBe(16)
    expect(tenthsFrom('7.25')).toBeNull()
    expect(tenthsFrom('-1')).toBeNull()
  })

  it('shows the error state when the sets cannot be read', async () => {
    const spy = vi.spyOn(repository.tyreSets, 'list').mockRejectedValue(new RepositoryError('internal', 'Tyres unavailable'))
    const { TireManagement } = await import('@/screens/workshop-ops/TireManagement')
    renderWithProviders(<TireManagement />, { role: 'advisor' })
    expect(await screen.findByText('Tyres unavailable')).toBeInTheDocument()
    spy.mockRestore()
  })
})
