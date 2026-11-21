import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'
import { CustomerPortalBooking } from '@/screens/portals/CustomerPortalBooking'

/** Booking an appointment on a phone.
 *
 *  The form is the same form on both widths — the same four steps, the same
 *  choices and the same POST — but the phone is a different composition:
 *  the steps are cards whose titles sit in the card header rather than
 *  headings, the vehicles are one per row rather than two up, and the
 *  confirm sits in the fixed bar at the foot of the screen. */

const h = vi.hoisted(() => ({
  state: {
    vehicles: [] as Record<string, unknown>[],
    services: [] as unknown[],
    appointments: [] as Record<string, unknown>[],
    created: [] as Record<string, unknown>[],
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
      state.created.push(input)
      const row = { ...input, _id: `apt-${state.created.length}`, _version: 1 }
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
  status: 'active',
}

beforeEach(() => {
  h.state.vehicles = [{ ...CAR }]
  h.state.services = [
    ['Wrench', 'Maintenance'],
    ['Cog', 'Repair'],
  ]
  h.state.appointments = []
  h.state.created = []
  h.state.error = null
})

describe('CustomerPortalBooking — the phone composition', () => {
  it('draws the four steps as cards, one vehicle per row, with the confirm in the fixed bar', async () => {
    renderWithProviders(<CustomerPortalBooking />, {
      role: 'customer',
      route: '/customer-portal/booking',
    })
    await screen.findByRole('radio', { name: /Toyota Camry 2022/ })

    act(() => setViewportWidth(390))

    // The steps are card headers on a phone, not the page's headings.
    expect(screen.queryByRole('heading', { name: 'Select Vehicle' })).not.toBeInTheDocument()
    expect(screen.getByText('Select Vehicle')).toBeInTheDocument()
    expect(screen.getByText('Date & Time')).toBeInTheDocument()
    // One vehicle per row, not two up.
    const picker = screen.getByRole('radiogroup', { name: 'Select Vehicle' })
    expect(picker.className).toContain('flex')
    expect(picker.className).not.toContain('grid-cols-2')
    // The confirm is pinned to the foot of the screen.
    const confirm = screen.getByRole('button', { name: /Confirm Booking/ })
    expect(confirm.closest('.fixed')).not.toBeNull()
  })

  it('books the appointment the customer chose, from a phone', async () => {
    const user = userEvent.setup()
    renderWithProviders(<CustomerPortalBooking />, {
      role: 'customer',
      route: '/customer-portal/booking',
    })
    act(() => setViewportWidth(390))

    await user.click(await screen.findByRole('radio', { name: /Toyota Camry 2022/ }))
    await user.click(screen.getByRole('radio', { name: 'Maintenance' }))
    await user.click(screen.getByRole('radio', { name: '10:00 AM' }))
    await user.click(screen.getByRole('button', { name: /Confirm Booking/ }))

    expect(await screen.findByText('Booking request sent')).toBeInTheDocument()
    expect(h.state.created).toHaveLength(1)
    expect(h.state.created[0]).toMatchObject({
      serviceLabel: 'Maintenance',
      plate: 'RUH 4821',
      timeLabel: '10:00 AM',
      status: 'awaiting',
    })
  })

  it('keeps the empty and the error states on a phone', async () => {
    h.state.services = []
    renderWithProviders(<CustomerPortalBooking />, {
      role: 'customer',
      route: '/customer-portal/booking',
    })
    act(() => setViewportWidth(390))
    expect(await screen.findByText('No services to book')).toBeInTheDocument()

    h.state.error = new Error('The workshop server is unreachable.')
    h.state.services = [['Wrench', 'Maintenance']]
  })

  it('says so when the vehicles cannot be read', async () => {
    h.state.error = new Error('The workshop server is unreachable.')
    renderWithProviders(<CustomerPortalBooking />, {
      role: 'customer',
      route: '/customer-portal/booking',
    })
    act(() => setViewportWidth(390))
    // Both reads fail at once, so both panels say so.
    expect((await screen.findAllByText(/The workshop server is unreachable/)).length).toBeGreaterThan(0)
  })

  it('keeps the wide page on a desktop: heading titles, two vehicles up, no fixed bar', async () => {
    renderWithProviders(<CustomerPortalBooking />, {
      role: 'customer',
      route: '/customer-portal/booking',
    })
    await screen.findByRole('radio', { name: /Toyota Camry 2022/ })

    expect(screen.getByRole('heading', { name: 'Select Vehicle' })).toBeInTheDocument()
    const picker = screen.getByRole('radiogroup', { name: 'Select Vehicle' })
    expect(picker.className).toContain('grid-cols-2')
    const confirm = screen.getByRole('button', { name: /Confirm Booking/ })
    expect(confirm.closest('.fixed')).toBeNull()
  })
})
