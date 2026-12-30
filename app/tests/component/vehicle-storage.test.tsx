import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, RepositoryError, type CollectionKey, type Collection } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { VehicleStorage } from '@/screens/workshop-ops/VehicleStorage'

/** Vehicle Storage (BLK-013 wave 2 · pack AC). Slots and stays are real
 *  collections; fees are integer halalas computed by the server at release;
 *  totals come from `GET /vehicle-storage/summary`. A storage fee is a recorded
 *  charge, not revenue — the screen must say it is not invoiced. */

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

async function seed(key: CollectionKey, row: Record<string, unknown>) {
  seedFixtureRows((repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>)[key], [row])
}

beforeEach(() => {
  live.api = null
})

describe('VehicleStorage', () => {
  it('fixture build: empty states and the server-totals note', async () => {
    const { VehicleStorage } = await import('@/screens/workshop-ops/VehicleStorage')
    const { container } = renderWithProviders(<VehicleStorage />, { role: 'frontdesk' })
    expect(await screen.findByText('Nothing in storage')).toBeInTheDocument()
    expect(screen.getByText('No storage slots yet')).toBeInTheDocument()
    expect(document.querySelector('[data-endpoint="vehicle-storage/summary"]')).not.toBeNull()
    expect(screen.queryByText('vehicle-storage/summary')).toBeNull()
    expect(container.textContent).not.toContain('Accrued Fees')
  })

  it('shows a stay still in storage with its fee pending release, not a made-up amount', async () => {
    await seed('storedItems', {
      slotId: 's1',
      kind: 'vehicle',
      label: 'Lexus LX · RUH 1122',
      status: 'stored',
      checkedInAt: '2026-09-20T08:00:00.000Z',
      checkedOutAt: null,
      dailyRateHalalas: 2500,
      feeHalalas: null,
      notes: null,
    })
    const { VehicleStorage } = await import('@/screens/workshop-ops/VehicleStorage')
    renderWithProviders(<VehicleStorage />, { role: 'frontdesk' })
    expect((await screen.findAllByText('Lexus LX · RUH 1122')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('On release').length).toBeGreaterThan(0)
    expect(screen.getAllByText('25.00 SAR').length).toBeGreaterThan(0)
  })

  it('live build: the server’s totals, in SAR, and stated as not invoiced', async () => {
    live.api = {
      storageSummary: async () => ({
        slots: 40,
        activeSlots: 38,
        occupiedSlots: 21,
        freeSlots: 17,
        stored: 21,
        storedVehicles: 9,
        storedTyreSets: 12,
        released: 140,
        accruedHalalas: 1_234_500,
        recordedFeesHalalas: 9_876_500,
        invoiced: false,
      }),
    }
    const { VehicleStorage } = await import('@/screens/workshop-ops/VehicleStorage')
    renderWithProviders(<VehicleStorage />, { role: 'frontdesk' })
    expect(await screen.findByText('12,345.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('98,765.00 SAR')).toBeInTheDocument()
    expect(screen.getByText(/not invoiced yet/)).toBeInTheDocument()
  })

  it('shows the error state when stays cannot be read', async () => {
    const spy = vi.spyOn(repository.storedItems, 'list').mockRejectedValue(new RepositoryError('internal', 'Storage unavailable'))
    const { VehicleStorage } = await import('@/screens/workshop-ops/VehicleStorage')
    renderWithProviders(<VehicleStorage />, { role: 'frontdesk' })
    expect(await screen.findByText('Storage unavailable')).toBeInTheDocument()
    spy.mockRestore()
  })
})
