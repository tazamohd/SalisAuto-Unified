import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { VehicleRegisterFacts, VehicleRegisterFigures } from '@contract'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

/** The Vehicles list with a server behind it (BOARD-013): what a row says about
 *  a car, the views and figures built on it, and what a role may not see. The
 *  demo build's list is `crm-vehicles` and `server-search-registries`. */
const h = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  calls: [] as { page: number; q?: string; view: string }[],
  figures: null as unknown,
}))

vi.mock('@/data/repository/apis-vehicle-register', () => ({
  vehicleRegisterApi: {
    async list(query: { page: number; pageSize: number; q?: string; view: string }) {
      h.calls.push(query)
      const rows = h.rows.filter((row) => !query.q || String(row.plate).includes(query.q))
      return { rows, page: { page: query.page, pageSize: query.pageSize, total: query.q ? rows.length : 60, totalPages: 3 } }
    },
    async figures() {
      if (h.figures instanceof Error) throw h.figures
      return h.figures
    },
  },
}))

import { Vehicles } from '@/screens/registry/Vehicles'

const NOTHING: VehicleRegisterFacts = {
  fleet: false,
  inShop: false,
  waitingForParts: false,
  lastVisitAt: null,
  bookedTodayMinute: null,
  nextService: null,
  paper: null,
}
const car = (n: number, plate: string, facts: Partial<VehicleRegisterFacts> = {}, row: Record<string, unknown> = {}) => ({
  _id: `V${n}`,
  _version: 1,
  plate,
  make: `Make ${n}`,
  owner: `Owner ${n}`,
  mileage: '84,400 km',
  mileageKm: 84_400,
  last: 'an old label',
  status: 'active',
  customerId: `C${n}`,
  vin: null,
  facts: { ...NOTHING, ...facts },
  ...row,
})
const next = (state: 'due' | 'near' | 'later', dueKm: number | null, dueDate: string | null = null) => ({
  nextService: { serviceType: 'Oil change', dueKm, dueDate, state },
})
const FIGURES: VehicleRegisterFigures = {
  vehicles: 3104,
  inactive: 9,
  fleet: 412,
  individuals: 2692,
  ownerless: 7,
  inShop: 24,
  inBay: 10,
  serviceDue: 214,
  papersExpiring: 61,
}

const rowOf = async (plate: string) => (await screen.findByText(plate)).closest('tr')!
const show = (route = '/vehicles', role: 'owner' | 'technician' = 'owner') =>
  renderWithProviders(<Vehicles />, { role, route })

beforeEach(() => {
  h.rows = [car(1, 'RUH 1001')]
  h.calls = []
  h.figures = FIGURES
  act(() => setViewportWidth(1280))
})

describe('Vehicles with a server: the row', () => {
  it('tags a car that is in the shop, held for parts, owned by a company and short of a paper', async () => {
    h.rows = [
      car(1, 'RUH 1001', {
        fleet: true,
        inShop: true,
        waitingForParts: true,
        lastVisitAt: new Date().toISOString(),
        paper: { kind: 'periodic_inspection', expiryDate: '2026-12-30', expired: false },
      }),
      car(2, 'RUH 1002', { paper: { kind: 'insurance', expiryDate: '2026-01-01', expired: true } }),
    ]
    show()
    const row = await rowOf('RUH 1001')
    for (const tag of ['In shop', 'Waiting for parts', 'Inspection ending', 'Fleet vehicle']) {
      expect(within(row).getByText(tag)).toBeInTheDocument()
    }
    expect(row).toHaveTextContent('Today')
    const other = await rowOf('RUH 1002')
    expect(within(other).getByText('Insurance expired')).toBeInTheDocument()
    expect(other).not.toHaveTextContent('In shop')
    expect(other).not.toHaveTextContent('an old label')
  })

  it('says what is due now, what is close, and what is still ahead', async () => {
    h.rows = [
      car(1, 'RUH 1001', next('due', 84_000)),
      car(2, 'RUH 1002', next('near', 85_000)),
      car(3, 'RUH 1003', next('later', 90_000, '2027-03-05')),
      car(4, 'RUH 1004', next('near', 99_000, '2027-01-05')),
    ]
    show()
    const due = await rowOf('RUH 1001')
    expect(due).toHaveTextContent('Due now')
    expect(within(due).getByText('Service due')).toBeInTheDocument()
    const near = await rowOf('RUH 1002')
    expect(near).toHaveTextContent('Within ~600 km')
    expect(near).not.toHaveTextContent('Service due')
    expect(await rowOf('RUH 1003')).toHaveTextContent('90,000 km·5 Mar 2027')
    expect(await rowOf('RUH 1004')).toHaveTextContent('99,000 km·5 Jan 2027')
  })

  it('shows today’s booking until the car has arrived', async () => {
    h.rows = [
      car(1, 'RUH 1001', { bookedTodayMinute: 900 }),
      car(2, 'RUH 1002', { bookedTodayMinute: 900, inShop: true, lastVisitAt: new Date().toISOString() }),
    ]
    show()
    expect(await rowOf('RUH 1001')).toHaveTextContent(/Appointment 3:00/)
    expect(await rowOf('RUH 1002')).not.toHaveTextContent('Appointment')
  })

  it('falls back to the recorded status when the shop is not theirs to see', async () => {
    h.rows = [car(1, 'RUH 1001', { fleet: null, inShop: null, waitingForParts: null }, { status: 'service' })]
    h.figures = { ...FIGURES, fleet: null, individuals: null, ownerless: null, inShop: null, inBay: null }
    show('/vehicles?view=shop', 'technician')
    expect(within(await rowOf('RUH 1001')).getByText('In Service')).toBeInTheDocument()
    await screen.findByRole('radio', { name: 'All (3,104)' })
    expect(screen.queryByRole('radio', { name: /^(In shop|Fleet|No owner)/ })).toBeNull()
    expect(screen.queryByRole('group', { name: 'In shop now' })).toBeNull()
    expect(h.calls.map((call) => call.view)).toEqual(['all'])
  })
})

describe('Vehicles with a server: figures and views', () => {
  it('draws the four figures with their splits, each a way to the cars it counts', async () => {
    show()
    const shop = await screen.findByRole('link', { name: /In shop now/ })
    expect(shop).toHaveTextContent('10 in a bay · 14 waiting')
    expect(shop).toHaveAttribute('href', '/vehicles?view=shop')
    expect(screen.getByText(/individuals/)).toHaveTextContent('2,692 individuals · 412 fleet')
    expect(screen.getByRole('link', { name: /Service due/ })).toHaveTextContent('214')
    const user = userEvent.setup()
    await user.click(screen.getByRole('link', { name: /Docs expiring/ }))
    expect(screen.getByRole('radio', { name: 'Docs expiring (61)' })).toBeChecked()
    await waitFor(() => expect(h.calls.at(-1)).toMatchObject({ view: 'papers', page: 1 }))
  })

  it('opens on the view in the address, and says how much of the list is shown', async () => {
    show('/vehicles?view=fleet')
    expect(await rowOf('RUH 1001')).toBeInTheDocument()
    expect(h.calls.every((call) => call.view === 'fleet')).toBe(true)
    expect(screen.getByText(/shown/)).toHaveTextContent('1 of 60 shown')
  })

  it('starts again at the first page when the search changes', async () => {
    const user = userEvent.setup()
    show()
    await rowOf('RUH 1001')
    await user.click(screen.getByRole('button', { name: /Next/ }))
    await waitFor(() => expect(h.calls.at(-1)).toMatchObject({ page: 2 }))
    await user.type(screen.getByRole('searchbox'), 'RUH')
    await waitFor(() => expect(h.calls.at(-1)).toMatchObject({ q: 'RUH', page: 1 }))
  })

  it('shows a dash, not a zero, when the figures cannot be read', async () => {
    h.figures = new Error('offline')
    show()
    expect(await rowOf('RUH 1001')).toBeInTheDocument()
    expect(await screen.findByText('—', { selector: '[role=group] *' })).toBeInTheDocument()
  })
})

describe('Vehicles with a server: adding one', () => {
  it('offers the page for a new customer with their car beside the vehicle form', async () => {
    show()
    expect(await screen.findByRole('link', { name: 'New customer & vehicle' })).toHaveAttribute('href', '/customers/new')
    expect(screen.getByRole('button', { name: 'Add New Vehicle' })).toBeInTheDocument()
  })

  it('keeps both on the phone, with the next service on the card', async () => {
    act(() => setViewportWidth(390))
    h.rows = [car(1, 'RUH 1001', next('near', 85_000))]
    show()
    await screen.findByText('RUH 1001')
    expect(screen.getByText('~600 km')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'New customer & vehicle' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add New Vehicle' })).toBeInTheDocument()
  })
})

describe('Vehicles with a server: cars without an owner', () => {
  const ownerless = [
    car(1, 'RUH 1001', {}, { owner: '', customerId: null }),
    car(2, 'RUH 1002', {}, { owner: 'Typed Name', customerId: null }),
    car(3, 'RUH 1003'),
  ]

  it('says so on the row, with the name that was typed for it, and only there', async () => {
    h.rows = ownerless
    show()
    expect(within(await rowOf('RUH 1001')).getByText('No owner on record')).toBeInTheDocument()
    const typed = await rowOf('RUH 1002')
    expect(within(typed).getByText('No owner on record')).toBeInTheDocument()
    expect(within(typed).getByText('Typed Name')).toBeInTheDocument()
    const owned = await rowOf('RUH 1003')
    expect(owned).toHaveTextContent('Owner 3')
    expect(owned).not.toHaveTextContent('No owner on record')
  })

  it('filters for them, and says how many are left', async () => {
    const user = userEvent.setup()
    show()
    await user.click(await screen.findByRole('radio', { name: 'No owner on record (7)' }))
    await waitFor(() => expect(h.calls.at(-1)).toMatchObject({ view: 'ownerless', page: 1 }))
  })

  it('says it on the phone card in Arabic too', async () => {
    act(() => setViewportWidth(390))
    h.rows = ownerless.slice(1, 2)
    renderWithProviders(<Vehicles />, { role: 'owner', route: '/vehicles', language: 'ar' })
    expect(await screen.findByText('Typed Name')).toBeInTheDocument()
    expect(screen.getByText(arabic('No owner on record'))).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: new RegExp(arabic('No owner on record')) })).toBeInTheDocument()
  })
})
