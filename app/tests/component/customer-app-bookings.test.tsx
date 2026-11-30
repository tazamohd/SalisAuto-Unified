import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { setViewportWidth } from '@/test-setup'
import {
  CustomerAppAppointments,
  CustomerAppGarage,
} from '@/screens/customer-app/CustomerApp'
import { arabic, renderWithProviders } from '../helpers/render'

/** The customer app's bookings and garage.
 *
 *  The repository here pages like the live API and narrows to the signed-in
 *  account the way the server's own `r_self` policy does, so a screen that
 *  trimmed or merged rows in the browser would be caught here.
 */

const h = vi.hoisted(() => ({
  /** The signed-in customer. The server scopes every read to them. */
  account: 'Ahmed Al-Rashid',
  vehicles: [] as Record<string, unknown>[],
  appointments: [] as Record<string, unknown>[],
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list(query: Record<string, unknown> = {}) {
      let rows = key === 'vehicles' ? h.vehicles : key === 'appointments' ? h.appointments : []
      if (key === 'vehicles') {
        // The customer's own cars and nothing else — the server's self scope.
        rows = rows.filter((row) => row.owner === h.account)
      }
      const pageSize = (query.pageSize as number | undefined) ?? 25
      const page = (query.page as number | undefined) ?? 1
      const start = (page - 1) * pageSize
      return {
        rows: rows.slice(start, start + pageSize),
        page: {
          page,
          pageSize,
          total: rows.length,
          totalPages: Math.max(1, Math.ceil(rows.length / pageSize)),
        },
      }
    },
    async get(id: string) {
      const rows = key === 'vehicles' ? h.vehicles : h.appointments
      const row = rows.find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create() {
      throw new actual.RepositoryError('unsupported', 'No writes in this build.')
    },
    async update() {
      throw new actual.RepositoryError('unsupported', 'No writes in this build.')
    },
    async delete() {
      throw new actual.RepositoryError('unsupported', 'No writes in this build.')
    },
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

function booking(over: Record<string, unknown> = {}) {
  return {
    _id: 'A1',
    time: '9:00 AM',
    cust: 'Ahmed Al-Rashid',
    veh: 'Toyota Camry 2022',
    plate: 'RUH 4821',
    svc: 'Maintenance',
    status: 'confirmed',
    bay: 'Bay 1',
    tech: 'Saeed Al-Zahrani',
    mins: 90,
    scheduledDate: '2099-01-05',
    ...over,
  }
}

/** Three visits still to come and three already behind the customer. */
const BOOKINGS = [
  booking({ _id: 'A1', scheduledDate: '2099-01-05', svc: 'Maintenance' }),
  booking({ _id: 'A2', scheduledDate: '2099-01-12', svc: 'Inspection', plate: 'RUH 2207' }),
  booking({ _id: 'A3', scheduledDate: '2099-02-02', svc: 'Diagnostic', plate: 'RUH 3308' }),
  booking({ _id: 'A4', scheduledDate: '2020-01-05', status: 'completed', svc: 'Maintenance' }),
  booking({ _id: 'A5', scheduledDate: '2020-03-12', status: 'completed', svc: 'Inspection', plate: 'RUH 2207' }),
  booking({ _id: 'A6', scheduledDate: '2021-02-02', status: 'cancelled', svc: 'Diagnostic', plate: 'RUH 3308' }),
]

/** A car whose name is also a word the product translates for a status. */
const NAMED_CAR = {
  _id: 'V1',
  plate: 'RUH 4821',
  make: 'Active',
  owner: 'Ahmed Al-Rashid',
  mileage: '42,180 km',
  last: '2 weeks ago',
  status: 'service',
}

const OTHER_CAR = {
  _id: 'V2',
  plate: 'RHS 9001',
  make: 'GMC Yukon 2023',
  owner: 'Sara Al-Mutairi',
  mileage: '12,000 km',
  last: '1 year ago',
  status: 'active',
}

beforeEach(() => {
  setViewportWidth(1280)
  h.account = 'Ahmed Al-Rashid'
  h.appointments = BOOKINGS
  h.vehicles = [NAMED_CAR, OTHER_CAR]
})

describe('the customer bookings', () => {
  it('reaches every booking, not the first four', async () => {
    renderWithProviders(<CustomerAppAppointments />, { role: 'customer', route: '/customer-app/appointments' })

    const upcoming = await screen.findByRole('region', { name: 'Upcoming' })
    const past = screen.getByRole('region', { name: 'Past' })
    expect(within(upcoming).getAllByRole('button')).toHaveLength(3)
    expect(within(past).getAllByRole('button')).toHaveLength(3)
  })

  it('tells the customer which visits are still to come', async () => {
    renderWithProviders(<CustomerAppAppointments />, { role: 'customer', route: '/customer-app/appointments' })

    const upcoming = await screen.findByRole('region', { name: 'Upcoming' })
    expect(within(upcoming).getByText('Maintenance')).toBeInTheDocument()
    expect(within(upcoming).getByText('Inspection')).toBeInTheDocument()
    expect(within(upcoming).getByText('Diagnostic')).toBeInTheDocument()

    const past = screen.getByRole('region', { name: 'Past' })
    expect(within(past).getAllByText('Completed')).toHaveLength(2)
    expect(within(past).getByText('Cancelled')).toBeInTheDocument()
  })

  it('opens a booking\u2019s own record', async () => {
    renderWithProviders(<CustomerAppAppointments />, { role: 'customer', route: '/customer-app/appointments' })

    const upcoming = await screen.findByRole('region', { name: 'Upcoming' })
    fireEvent.click(within(upcoming).getByText('Maintenance'))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Booking details')).toBeInTheDocument()
    expect(within(dialog).getByText('Saeed Al-Zahrani')).toBeInTheDocument()
    expect(within(dialog).getByText('Bay 1')).toBeInTheDocument()
    expect(within(dialog).getByText('2099-01-05')).toBeInTheDocument()
  })

  it('shows the empty state when the customer has no bookings', async () => {
    h.appointments = []
    renderWithProviders(<CustomerAppAppointments />, { role: 'customer', route: '/customer-app/appointments' })

    expect(await screen.findByText('No upcoming appointment')).toBeInTheDocument()
    expect(screen.getByText('Book a service and it appears here.')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Upcoming' })).not.toBeInTheDocument()
  })
})

describe('the customer garage', () => {
  it('shows the car the signed-in account owns, and no other\u2019s', async () => {
    renderWithProviders(<CustomerAppGarage />, { role: 'customer', route: '/customer-app/garage' })

    expect(await screen.findByText('Active')).toBeInTheDocument()
    expect(screen.queryByText('GMC Yukon 2023')).not.toBeInTheDocument()
  })

  it('holds the ownership when another account signs in', async () => {
    renderWithProviders(<CustomerAppGarage />, { role: 'customer', route: '/customer-app/garage' })
    expect(await screen.findByText('Active')).toBeInTheDocument()

    // The second account signs in: the garage holds that account's cars and
    // nothing of the first one's.
    cleanup()
    h.account = 'Sara Al-Mutairi'
    renderWithProviders(<CustomerAppGarage />, { role: 'customer', route: '/customer-app/garage' })

    expect(await screen.findByText('GMC Yukon 2023')).toBeInTheDocument()
    expect(screen.queryByText('Active')).not.toBeInTheDocument()
  })

  it('renders the customer\u2019s own name for the car as data, in both languages', async () => {
    renderWithProviders(<CustomerAppGarage />, { role: 'customer', route: '/customer-app/garage', language: 'ar' })

    // "Active" is a status the product translates. A car named Active must
    // still read Active in Arabic — it is the customer's own name for it.
    expect(await screen.findByText('Active')).toBeInTheDocument()
    expect(screen.queryByText(arabic('Active'))).not.toBeInTheDocument()
  })

  it('points the customer at the one place they can add a car', async () => {
    renderWithProviders(<CustomerAppGarage />, { role: 'customer', route: '/customer-app/garage' })

    expect(await screen.findByText('Add a car in My Vehicles and it appears here.')).toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'My Vehicles' })
    expect(link).toHaveAttribute('href', '/customer-portal/vehicles')
  })
})
