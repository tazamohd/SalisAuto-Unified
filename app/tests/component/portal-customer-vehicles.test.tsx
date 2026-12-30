import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'
import { CustomerPortalVehicles } from '@/screens/portals/CustomerPortalVehicles'

/** The customer's garage on a phone.
 *
 *  The screen has two compositions: the wide page the customer portal draws
 *  and the phone one — the same cars, the same states and the same actions,
 *  laid out as a stack of cards with «Add Vehicle» in the action bar at the
 *  foot. This proves the phone half is a different composition and not the
 *  wide page squeezed into 390px: the card's label/value rows exist only on
 *  the phone, and the primary action sits in a fixed bar only on the phone. */

const h = vi.hoisted(() => ({
  state: {
    vehicles: [] as Record<string, unknown>[],
    error: null as unknown,
  },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const { state } = h
  const rowsOf = (key: string) =>
    (state as unknown as Record<string, Record<string, unknown>[]>)[key] ?? []

  const collection = (key: string) => ({
    async list() {
      if (state.error) throw state.error
      const rows = rowsOf(key)
      return { rows, page: { page: 1, pageSize: rows.length || 1, total: rows.length, totalPages: 1 } }
    },
    async get(id: string) {
      const row = rowsOf(key).find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create(input: Record<string, unknown>) {
      const row = { ...input, _id: `NEW${rowsOf(key).length}`, _version: 1 }
      rowsOf(key).push(row)
      return row
    },
    async update() {
      return {}
    },
    async delete() {},
    async bulkCreate() {
      return []
    },
    async bulkUpdate() {
      return []
    },
    async bulkDelete() {},
  })

  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

const CAR = {
  _id: 'veh-1',
  plate: 'RUH 4821',
  make: 'Toyota Camry 2022',
  owner: 'Ahmed Al-Rashid',
  mileage: '42,180 km',
  status: 'active',
  customerId: 'cus-1',
}

beforeEach(() => {
  h.state.vehicles = [{ ...CAR }]
  h.state.error = null
})

describe('CustomerPortalVehicles — the phone composition', () => {
  it('stacks the garage as cards with labelled rows, and puts «Add Vehicle» in the action bar', async () => {
    renderWithProviders(<CustomerPortalVehicles />, {
      role: 'customer',
      route: '/customer-portal/vehicles',
    })
    await screen.findByText('Toyota Camry 2022')

    act(() => setViewportWidth(390))

    // The page's one heading, the compact title block's.
    expect(screen.getByRole('heading', { level: 1, name: 'My Vehicles' })).toBeInTheDocument()
    // The card's label/value rows — what the wide row shows, labelled.
    expect(screen.getByText('Plate')).toBeInTheDocument()
    expect(screen.getByText('Odometer')).toBeInTheDocument()
    expect(screen.getByText('RUH 4821')).toBeInTheDocument()
    expect(screen.getByText('Active')).toBeInTheDocument()
    // The primary action is in the fixed bar at the foot of the screen.
    const add = screen.getByRole('button', { name: /Add Vehicle/ })
    expect(add.closest('.fixed')).not.toBeNull()
    // And the way on to the booking is still there.
    expect(screen.getByRole('link', { name: 'Book Appointment' })).toHaveAttribute(
      'href',
      '/customer-portal/booking',
    )
  })

  it('keeps the empty state, and gives staff neither the cars nor the add action', async () => {
    h.state.vehicles = []
    renderWithProviders(<CustomerPortalVehicles />, {
      role: 'customer',
      route: '/customer-portal/vehicles',
    })
    act(() => setViewportWidth(390))
    expect(await screen.findByText('No vehicles on file')).toBeInTheDocument()

    cleanup()
    // A customer may file a car in their own garage — that is the screen.
    h.state.vehicles = [{ ...CAR }]
    renderWithProviders(<CustomerPortalVehicles />, {
      role: 'customer',
      route: '/customer-portal/vehicles',
    })
    await screen.findByText('Toyota Camry 2022')
    act(() => setViewportWidth(390))
    expect(screen.getByRole('button', { name: /Add Vehicle/ })).toBeInTheDocument()

    cleanup()
    // Staff are told whose portal this is: no cars and no control to add one.
    renderWithProviders(<CustomerPortalVehicles />, {
      role: 'technician',
      route: '/customer-portal/vehicles',
    })
    act(() => setViewportWidth(390))
    expect(await screen.findByText('This is the customer’s own portal')).toBeInTheDocument()
    expect(screen.queryByText('Toyota Camry 2022')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Add Vehicle/ })).not.toBeInTheDocument()
  })

  it('says so when the garage cannot be read', async () => {
    h.state.error = new Error('The workshop server is unreachable.')
    renderWithProviders(<CustomerPortalVehicles />, {
      role: 'customer',
      route: '/customer-portal/vehicles',
    })
    act(() => setViewportWidth(390))
    expect(await screen.findByText(/The workshop server is unreachable/)).toBeInTheDocument()
  })

  it('keeps the wide page on a desktop: no action bar, no label/value rows', async () => {
    renderWithProviders(<CustomerPortalVehicles />, {
      role: 'customer',
      route: '/customer-portal/vehicles',
    })
    await screen.findByText('Toyota Camry 2022')

    const add = screen.getByRole('button', { name: /Add Vehicle/ })
    expect(add.closest('.fixed')).toBeNull()
    expect(screen.queryByText('Odometer')).not.toBeInTheDocument()
    expect(screen.queryByText('Plate')).not.toBeInTheDocument()
  })
})
