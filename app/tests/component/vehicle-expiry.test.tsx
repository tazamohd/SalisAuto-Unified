import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** A vehicle's expiry dates (MM-02) — the Vehicle 360 panel.
 *
 *  The panel records the day each paper runs out and shows it. Three things
 *  are worth a test:
 *
 *  - a paper that has passed says **Expired**, and not a negative number of
 *    days;
 *  - a role that may not change vehicles sees the dates but **no way to
 *    record one**;
 *  - the panel says the date and the days, and **no rule** about what an
 *    expired document permits — this system has not been able to answer that
 *    question, so it must not appear to have.
 */

const live = vi.hoisted(() => ({
  api: null as unknown as {
    listVehicleDocuments: (vehicleId: string) => Promise<
      {
        _id: string
        _version: number
        _createdAt: string
        _updatedAt: string
        vehicleId: string
        kind: 'registration' | 'insurance' | 'periodic_inspection'
        referenceNumber: string | null
        issuedOn: string | null
        expiresOn: string
        notes: string | null
        daysLeft: number
        severity: string
        expired: boolean
      }[]
    >
    createVehicleDocument: (input: unknown) => Promise<unknown>
  } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get documentExpiryApi() {
      return live.api
    },
  }
})

function document(overrides: Record<string, unknown> = {}) {
  return {
    _id: '01VECDOC0000000000000000A',
    _version: 1,
    _createdAt: '2026-06-01T00:00:00.000Z',
    _updatedAt: '2026-06-01T00:00:00.000Z',
    vehicleId: '01JVEHICLE0000000000000001',
    kind: 'registration',
    referenceNumber: 'REG-1',
    issuedOn: null,
    expiresOn: '2099-01-01',
    notes: null,
    daysLeft: 45,
    severity: 'info',
    expired: false,
    ...overrides,
  }
}

beforeEach(() => {
  live.api = {
    listVehicleDocuments: async () => [document()],
    createVehicleDocument: async () => ({ _id: '01VECDOC0000000000000000B' }),
  }
})

describe('VehicleExpiryPanel', () => {
  it('shows the paper and the day it runs out', async () => {
    const { VehicleExpiryPanel } = await import('@/screens/registry/VehicleExpiryPanel')
    renderWithProviders(<VehicleExpiryPanel vehicleId="01JVEHICLE0000000000000001" />, { role: 'owner' })

    expect(await screen.findByText('Registration')).toBeInTheDocument()
    expect(screen.getByText(/2099-01-01/)).toBeInTheDocument()
    expect(screen.getByText(/45 Days Left/)).toBeInTheDocument()
  })

  it('says a past date is expired, rather than showing a negative number of days', async () => {
    live.api = {
      listVehicleDocuments: async () => [document({ expiresOn: '2020-01-01', daysLeft: -5, expired: true })],
      createVehicleDocument: async () => ({ _id: '01VECDOC0000000000000000B' }),
    }
    const { VehicleExpiryPanel } = await import('@/screens/registry/VehicleExpiryPanel')
    const { container } = renderWithProviders(<VehicleExpiryPanel vehicleId="01JVEHICLE0000000000000001" />, {
      role: 'owner',
    })

    expect(await screen.findByText('Expired')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/-\d+ Days Left/)
  })

  it('offers no way to record a document to a role that may not change vehicles', async () => {
    const { VehicleExpiryPanel } = await import('@/screens/registry/VehicleExpiryPanel')
    renderWithProviders(<VehicleExpiryPanel vehicleId="01JVEHICLE0000000000000001" />, { role: 'hr' })

    expect(await screen.findByText('Registration')).toBeInTheDocument()
    expect(screen.queryByText('Record a document')).not.toBeInTheDocument()
  })

  it('states the date and the days, and no rule about what an expiry permits', async () => {
    const { VehicleExpiryPanel } = await import('@/screens/registry/VehicleExpiryPanel')
    const { container } = renderWithProviders(<VehicleExpiryPanel vehicleId="01JVEHICLE0000000000000001" />, {
      role: 'owner',
    })

    await screen.findByText('Registration')
    expect(container.textContent).toContain('2099-01-01')
    expect(container.textContent).not.toMatch(/illegal|prohibited|must not|not allowed|licence suspended/i)
  })
})
