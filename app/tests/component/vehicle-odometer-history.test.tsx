import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { repository, type CollectionKey, type Collection } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** The vehicle screen's odometer history (CC-04).
 *
 *  The readings on this screen are the workshop's own record of its own cars:
 *  one row per capture — the job card's check-in, a digital walkaround, the
 *  delivery sign-off — written by the server, never by a screen. A reading a
 *  supervisor overrode is marked as one, with the reason they gave, because a
 *  lower number on a car's record is a question and the answer belongs beside
 *  it rather than in a comment nobody reads later. */

async function seed(key: CollectionKey, row: Record<string, unknown>) {
  return seedFixtureRows((repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>)[key], [row])[0] as { _id: string }
}

describe('the vehicle screen’s odometer history', () => {
  it('lists the readings taken on the car, and says which one a supervisor overrode', async () => {
    const vehicle = await seed('vehicles', {
      id: 'CC04-CAR',
      plate: 'RHS 4401',
      make: 'Toyota Hilux 2023',
      mileage: '50,000 km',
      status: 'active',
    })
    await seed('odometerReadings', {
      vehicleId: vehicle._id,
      jobCardId: null,
      source: 'checkin',
      km: 50000,
      recordedBy: null,
      recordedAt: '2026-10-18T08:00:00.000Z',
      flagged: false,
      overrideBy: null,
      overrideReason: null,
      overrideAt: null,
    })
    await seed('odometerReadings', {
      vehicleId: vehicle._id,
      jobCardId: null,
      source: 'delivery',
      km: 49000,
      recordedBy: null,
      recordedAt: '2026-10-19T08:00:00.000Z',
      flagged: true,
      overrideBy: '01JSUPERVISOR0000000000001',
      overrideReason: 'Cluster replaced under warranty',
      overrideAt: '2026-10-19T08:00:00.000Z',
    })

    const { VehicleDetail } = await import('@/screens/registry/VehicleDetail')
    renderWithProviders(<VehicleDetail />, { role: 'owner', route: `/vehicle-detail?id=${vehicle._id}` })

    expect(await screen.findByText('Odometer History')).toBeInTheDocument()
    /* The heading is up while the readings are still loading, so wait for one. */
    expect(await screen.findByText('49,000 km')).toBeInTheDocument()
    /* Both readings, each with where it was taken. The car’s own odometer
     * figure is in the stat strip too, so the first reading appears twice. */
    expect(screen.getAllByText('50,000 km').length).toBeGreaterThan(0)
    expect(screen.getByText(/Check-in/)).toBeInTheDocument()
    expect(screen.getByText(/Delivery/)).toBeInTheDocument()
    /* The overridden one says so, in orange, and carries the reason. */
    expect(screen.getByText('Rollback override')).toBeInTheDocument()
    expect(screen.getByText('Cluster replaced under warranty')).toBeInTheDocument()
  })

  it('shows the honest empty state when the car has no readings yet', async () => {
    const vehicle = await seed('vehicles', {
      id: 'CC04-EMPTY',
      plate: 'RHS 4402',
      make: 'Toyota Hilux 2023',
      mileage: '0 km',
      status: 'active',
    })

    const { VehicleDetail } = await import('@/screens/registry/VehicleDetail')
    renderWithProviders(<VehicleDetail />, { role: 'owner', route: `/vehicle-detail?id=${vehicle._id}` })

    expect(await screen.findByText('No odometer readings yet')).toBeInTheDocument()
  })
})
