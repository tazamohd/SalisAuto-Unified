import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { PortalAppointments } from '@/screens/portals/misc/PortalAppointments'
import { renderWithProviders } from '../helpers/render'

/** Portal Appointments (F-123).
 *
 *  The empty state used to promise "another status filter, or add a booking"
 *  while the screen had neither — no filter control, and no way to reach a
 *  booking form. Both are here now, and this suite pins that each promise
 *  lands somewhere real: the filter is the server's own `filter[status]`, and
 *  the booking link goes to the booking screen the signed-in role may open.
 *
 *  The repository pages like the live API — 25 rows a page — so the pager and
 *  the server's total are exercised against thirty bookings.
 */

const h = vi.hoisted(() => ({
  appointments: [] as Record<string, unknown>[],
  calls: [] as Record<string, unknown>[],
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const collection = (key: string) => ({
    async list(query: Record<string, unknown> = {}) {
      h.calls.push(query)
      let rows = key === 'appointments' ? h.appointments : []
      const filter = query.filter as Record<string, unknown> | undefined
      if (filter) {
        for (const [field, value] of Object.entries(filter)) {
          rows = rows.filter((row) => String(row[field]) === String(value))
        }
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
      const row = h.appointments.find((r) => r._id === id)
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

/** Thirty bookings, each with its own customer, car, plate and bay. */
function appointment(index: number, over: Record<string, unknown> = {}) {
  return {
    _id: `APT${String(index + 1).padStart(3, '0')}`,
    time: '9:00 AM',
    cust: `Customer ${index + 1}`,
    veh: `Car ${index + 1}`,
    plate: `RUH ${4821 + index}`,
    svc: 'Maintenance',
    status: 'confirmed',
    bay: `Bay ${index + 1}`,
    tech: `Technician ${index + 1}`,
    mins: 90,
    scheduledDate: `2099-01-${String(index + 1).padStart(2, '0')}`,
    ...over,
  }
}

beforeEach(() => {
  h.appointments = Array.from({ length: 30 }, (_, index) => appointment(index))
  h.calls = []
})

describe('the portal appointment list', () => {
  it('shows each booking with its own details', async () => {
    renderWithProviders(<PortalAppointments />, { role: 'manager', route: '/portal-appointments' })

    const table = await screen.findByRole('table')
    expect(await within(table).findByText('Customer 1')).toBeInTheDocument()
    expect(within(table).getByText('Car 1')).toBeInTheDocument()
    expect(within(table).getByText('RUH 4821')).toBeInTheDocument()
    expect(within(table).getByText('Bay 1')).toBeInTheDocument()
    expect(within(table).getByText('Technician 1')).toBeInTheDocument()
    expect(within(table).getByText('2099-01-01 9:00 AM')).toBeInTheDocument()
  })

  it('pages through the whole register, and says how much of it there is', async () => {
    renderWithProviders(<PortalAppointments />, { role: 'manager', route: '/portal-appointments' })

    // The server's own total, beside a pager over the pages.
    expect(await screen.findByText('1–25 of 30')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))

    await waitFor(() => expect(h.calls.some((call) => call.page === 2)).toBe(true))
    expect(await screen.findByText('26–30 of 30')).toBeInTheDocument()
  })

  it('filters by status on the server, not in the page the browser holds', async () => {
    renderWithProviders(<PortalAppointments />, { role: 'manager', route: '/portal-appointments' })

    await screen.findByText('Customer 1')
    fireEvent.click(screen.getByRole('radio', { name: 'Awaiting' }))

    await waitFor(() =>
      expect(
        h.calls.some(
          (call) =>
            (call.filter as Record<string, unknown> | undefined)?.status === 'awaiting',
        ),
      ).toBe(true),
    )
  })
})

describe('the portal appointment empty state', () => {
  it('sends a customer to the booking form they may open', async () => {
    h.appointments = []
    renderWithProviders(<PortalAppointments />, { role: 'customer', route: '/portal-appointments' })

    expect(await screen.findByText('No appointments in this view')).toBeInTheDocument()
    expect(screen.getByText('Try another status filter, or add a booking.')).toBeInTheDocument()
    // A customer is a `self`-scoped principal: the workshop's own booking
    // screen is not theirs to open, so the promise lands on the portal's.
    const link = screen.getByRole('link', { name: /Book Appointment/ })
    expect(link).toHaveAttribute('href', '/customer-portal/booking')
  })

  it('sends a staff role to the workshop booking form', async () => {
    h.appointments = []
    renderWithProviders(<PortalAppointments />, { role: 'manager', route: '/portal-appointments' })

    const link = await screen.findByRole('link', { name: /Book Appointment/ })
    expect(link).toHaveAttribute('href', '/book-appointment')
  })

  it('offers the status filter it promises', async () => {
    h.appointments = []
    renderWithProviders(<PortalAppointments />, { role: 'manager', route: '/portal-appointments' })

    await screen.findByText('No appointments in this view')
    expect(screen.getByRole('radio', { name: 'Awaiting' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Confirmed' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'No-show' })).toBeInTheDocument()
  })
})
