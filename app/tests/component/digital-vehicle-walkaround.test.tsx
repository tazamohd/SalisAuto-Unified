import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, RepositoryError, type CollectionKey } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Digital Vehicle Walkaround (BLK-013 wave 2 · pack AC). Walkarounds are a
 *  real collection with damage marks and A1-stored photos; totals come from
 *  `GET /workshop/walkarounds/summary`. The design's "shared" and "awaiting
 *  review" counts have nothing behind them and must not appear as zeros. */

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
  await (repository as unknown as Record<string, { create: (r: unknown) => Promise<unknown> }>)[key].create(row)
}

beforeEach(() => {
  live.api = null
})

describe('DigitalVehicleWalkaround', () => {
  it('fixture build: empty state and an honest note about the absent figures', async () => {
    const { DigitalVehicleWalkaround } = await import('@/screens/workshop-ops/DigitalVehicleWalkaround')
    const { container } = renderWithProviders(<DigitalVehicleWalkaround />, { role: 'frontdesk' })
    expect(await screen.findByText('No walkarounds recorded yet')).toBeInTheDocument()
    expect(screen.getByText(/Sharing a walkaround with the customer and reviewing it are not tracked/)).toBeInTheDocument()
    expect(screen.getByText('workshop/walkarounds/summary')).toBeInTheDocument()
    for (const fabricated of ['Shared', 'Awaiting Review']) expect(container.textContent).not.toContain(fabricated)
  })

  it('lists a recorded walkaround with its damage count and fuel', async () => {
    await seed('vehicleWalkarounds', {
      vehicleLabel: 'Kia Sportage · RUH 7751',
      kind: 'checkin',
      odometerKm: 58210,
      fuelEighths: 3,
      damage: [{ zone: 'front', kind: 'scratch' }],
      damageCount: 1,
      notes: null,
    })
    const { DigitalVehicleWalkaround } = await import('@/screens/workshop-ops/DigitalVehicleWalkaround')
    renderWithProviders(<DigitalVehicleWalkaround />, { role: 'frontdesk' })
    expect((await screen.findAllByText('Kia Sportage · RUH 7751')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('3/8').length).toBeGreaterThan(0)
  })

  it('live build: the tiles are the server’s counts', async () => {
    live.api = {
      walkaroundSummary: async () => ({
        walkarounds: 203,
        checkin: 150,
        checkout: 53,
        withDamage: 41,
        damageMarks: 77,
        photos: 612,
        sharingTracked: false,
        reviewTracked: false,
      }),
    }
    const { DigitalVehicleWalkaround } = await import('@/screens/workshop-ops/DigitalVehicleWalkaround')
    renderWithProviders(<DigitalVehicleWalkaround />, { role: 'frontdesk' })
    expect(await screen.findByText('203')).toBeInTheDocument()
    expect(screen.getByText('612')).toBeInTheDocument()
  })

  it('shows the error state when walkarounds cannot be read', async () => {
    const spy = vi
      .spyOn(repository.vehicleWalkarounds, 'list')
      .mockRejectedValue(new RepositoryError('internal', 'Walkarounds unavailable'))
    const { DigitalVehicleWalkaround } = await import('@/screens/workshop-ops/DigitalVehicleWalkaround')
    renderWithProviders(<DigitalVehicleWalkaround />, { role: 'frontdesk' })
    expect(await screen.findByText('Walkarounds unavailable')).toBeInTheDocument()
    spy.mockRestore()
  })
})
