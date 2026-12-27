import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { setViewportWidth } from '@/test-setup'
import {
  CustomerAppAppointments,
  CustomerAppGarage,
  CustomerAppHome,
  CustomerAppServiceTracking,
} from '@/screens/customer-app/CustomerApp'
import { renderWithProviders } from '../helpers/render'

/** The customer app's phone layouts.
 *
 *  The customer app renders inside a 430px frame on every viewport, so the
 *  phone composition is the one that has to fit. These tests drive the four
 *  screens at 390px and at 1280px and assert that the two are genuinely
 *  different compositions — a card of labelled lines on the phone, the wide
 *  row on the desktop — and that the phone keeps everything the desktop has:
 *  the same rows, the same actions, the same back link, the same approval.
 */

const h = vi.hoisted(() => ({
  rows: {
    vehicles: [] as Record<string, unknown>[],
    jobs: [] as Record<string, unknown>[],
    appointments: [] as Record<string, unknown>[],
  },
  /** A collection that refuses, so the error path can be driven. */
  fail: {} as Record<string, Error>,
  work: {
    list: null as ReturnType<typeof vi.fn> | null,
    openApproval: null as ReturnType<typeof vi.fn> | null,
    payOnline: null as ReturnType<typeof vi.fn> | null,
  },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const rowsOf = (key: string) =>
    (h.rows as unknown as Record<string, Record<string, unknown>[]>)[key] ?? []

  const collection = (key: string) => ({
    async list() {
      const failure = h.fail[key]
      if (failure) throw failure
      const rows = rowsOf(key)
      return { rows, page: { page: 1, pageSize: rows.length || 1, total: rows.length, totalPages: 1 } }
    },
    async get(id: string) {
      const row = rowsOf(key).find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create(input: Record<string, unknown>) {
      return { ...input, _id: 'NEW', _version: 1 }
    },
    async update(id: string, patch: Record<string, unknown>) {
      return { _id: id, ...patch }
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
    get customerWorkApi() {
      return h.work
    },
  }
})

const VEHICLE = {
  _id: 'V1',
  plate: 'RUH 4821',
  make: 'Toyota Camry 2022',
  owner: 'Ahmed Al-Rashid',
  mileage: '42,180 km',
  last: '2 weeks ago',
  status: 'service',
}

const JOB = {
  _id: 'J1',
  id: 'A3F8B2C1',
  cust: 'Ahmed Al-Rashid',
  veh: 'Toyota Camry 2022',
  st: 'in_progress',
  stage: 'estimate',
  etaAt: '2026-11-21T10:30:00.000Z',
  etaPaused: false,
}

const APPOINTMENT = {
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
}

const NO_PICKUP = { state: 'not_applicable', code: null, expiresAt: null, usedAt: null, reason: null }
const APPROVAL = { estimateId: 'e1', estimateCode: 'EST-77', linkExpiresAt: '2026-11-01T00:00:00.000Z' }

function workCard(overrides: Record<string, unknown>) {
  return {
    jobCardId: '01JOB000000000000000000001',
    code: 'A3F8B2C1',
    vehicleLabel: 'Toyota Camry 2022',
    stage: 'estimate',
    approval: null,
    pickup: NO_PICKUP,
    invoices: [],
    ...overrides,
  }
}

beforeEach(() => {
  h.fail = {}
  h.rows.vehicles = [{ ...VEHICLE }]
  h.rows.jobs = [{ ...JOB }]
  h.rows.appointments = [{ ...APPOINTMENT }]
  h.work.list = vi.fn().mockResolvedValue({ cards: [] })
  h.work.openApproval = vi.fn().mockResolvedValue({ path: '/estimate-approval?token=abc', expiresAt: APPROVAL.linkExpiresAt })
  h.work.payOnline = vi.fn()
})

/** The home and tracking screens follow the customer-flow canvas
 *  (`C02-Home`, `C06-Track`), which draws one composition for the 430px frame:
 *  the same screen at 390px and at 1280px, opening on the navy band. */
const QUICK_ACTIONS = [
  '/customer-portal/booking',
  '/customer-app/service-tracking',
  '/customer-app/orders',
  '/customer-app/appointments',
]

async function expectHomeComposition() {
  // The navy greeting band owns the page's one heading: the customer's name.
  expect(await screen.findByText('Welcome back')).toBeInTheDocument()
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)

  // The car card carries its odometer and the active job its number.
  expect(await screen.findByText('A3F8B2C1')).toBeInTheDocument()
  expect(screen.getByText('Mileage')).toBeInTheDocument()

  // The stage rail still marks exactly one current step.
  const rail = screen.getByRole('list', { name: 'Service stages' })
  expect(within(rail).getAllByRole('listitem')).toHaveLength(6)
  expect(rail.querySelectorAll('[aria-current="step"]')).toHaveLength(1)

  // The board's four quick actions, each a real route.
  const shortcuts = screen.getByRole('navigation', { name: 'Quick actions' })
  expect(within(shortcuts).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(QUICK_ACTIONS)
}

describe('CustomerAppHome — the C02 composition', () => {
  it('opens on the greeting band, the car card, the rail and the quick actions at 390px', async () => {
    setViewportWidth(390)
    renderWithProviders(<CustomerAppHome />, { role: 'customer', route: '/customer-app/home' })
    await expectHomeComposition()
  })

  it('keeps the track-service action', async () => {
    const user = userEvent.setup()
    setViewportWidth(390)
    renderWithProviders(
      <Routes>
        <Route path="/customer-app/home" element={<CustomerAppHome />} />
        <Route path="/customer-app/service-tracking" element={<div>the tracking screen</div>} />
      </Routes>,
      { role: 'customer', route: '/customer-app/home' },
    )

    await user.click(await screen.findByRole('button', { name: /Track service/ }))
    expect(await screen.findByText('the tracking screen')).toBeInTheDocument()
  })

  it('draws the same composition on a wide viewport, since the app is a 430px frame', async () => {
    setViewportWidth(1280)
    renderWithProviders(<CustomerAppHome />, { role: 'customer', route: '/customer-app/home' })
    await expectHomeComposition()
  })
})

describe('CustomerAppGarage — phone layout', () => {
  it('gives every car its own card at 390px', async () => {
    setViewportWidth(390)
    renderWithProviders(<CustomerAppGarage />, { role: 'customer', route: '/customer-app/garage' })

    expect(await screen.findByRole('heading', { level: 1, name: 'My Garage' })).toBeInTheDocument()
    expect(screen.getByText('Toyota Camry 2022')).toBeInTheDocument()
    expect(screen.getByText('RUH 4821')).toBeInTheDocument()
    expect(screen.getByText('Plate')).toBeInTheDocument()
    expect(screen.getByText('Mileage')).toBeInTheDocument()
    expect(screen.getByText('Last Service')).toBeInTheDocument()
    // The customer adds their own car — `vehicles` grants `customer` `vc` —
    // so the note points at the one place they can add one, and that place is
    // a real destination rather than a dead end.
    expect(screen.getByText(/Add a car in My Vehicles and it appears here/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'My Vehicles' })).toHaveAttribute(
      'href',
      '/customer-portal/vehicles',
    )
  })

  it('says so when the customer has no car yet', async () => {
    h.rows.vehicles = []
    setViewportWidth(390)
    renderWithProviders(<CustomerAppGarage />, { role: 'customer', route: '/customer-app/garage' })

    expect(await screen.findByText('No vehicles yet')).toBeInTheDocument()
    expect(screen.queryByText('Plate')).not.toBeInTheDocument()
  })

  it('leaves the wide composition to the desktop', async () => {
    setViewportWidth(1280)
    renderWithProviders(<CustomerAppGarage />, { role: 'customer', route: '/customer-app/garage' })

    expect(await screen.findByText('Toyota Camry 2022')).toBeInTheDocument()
    // The desktop heading is a sub-heading; the phone's is the page title.
    expect(screen.getByRole('heading', { level: 2, name: 'My Garage' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
    expect(screen.queryByText('Mileage')).not.toBeInTheDocument()
  })
})

describe('CustomerAppAppointments — phone layout', () => {
  it('gives every booking its own card at 390px, and keeps the booking action', async () => {
    setViewportWidth(390)
    renderWithProviders(<CustomerAppAppointments />, { role: 'customer', route: '/customer-app/appointments' })

    expect(await screen.findByRole('heading', { level: 1, name: 'My Bookings' })).toBeInTheDocument()
    expect(screen.getByText('Maintenance')).toBeInTheDocument()
    expect(screen.getByText('Time')).toBeInTheDocument()
    expect(screen.getByText('Vehicle')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Book Service/ })).toBeInTheDocument()
  })

  it('sends the customer to the form that books', async () => {
    const user = userEvent.setup()
    setViewportWidth(390)
    renderWithProviders(
      <Routes>
        <Route path="/customer-app/appointments" element={<CustomerAppAppointments />} />
        <Route path="/customer-portal/booking" element={<div>the booking form</div>} />
      </Routes>,
      { role: 'customer', route: '/customer-app/appointments' },
    )

    await user.click(await screen.findByRole('button', { name: /Book Service/ }))
    expect(await screen.findByText('the booking form')).toBeInTheDocument()
  })

  it('leaves the wide composition to the desktop', async () => {
    setViewportWidth(1280)
    renderWithProviders(<CustomerAppAppointments />, { role: 'customer', route: '/customer-app/appointments' })

    expect(await screen.findByText('Maintenance')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'My Bookings' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument()
    expect(screen.queryByText('Time')).not.toBeInTheDocument()
  })
})

async function expectTrackingComposition() {
  expect(await screen.findByRole('heading', { level: 1, name: /Service Tracking/ })).toBeInTheDocument()
  expect(await screen.findByText('A3F8B2C1')).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 2, name: 'Toyota Camry 2022' })).toBeInTheDocument()
  expect(screen.getByText('stages complete')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/customer-app/home')
}

describe('CustomerAppServiceTracking — the C06 composition', () => {
  it('puts the car and its ready-by time on the navy band, and keeps the back link', async () => {
    setViewportWidth(390)
    renderWithProviders(<CustomerAppServiceTracking />, {
      role: 'customer',
      route: '/customer-app/service-tracking',
    })
    await expectTrackingComposition()
  })

  it('offers the approval when the server says an estimate waits', async () => {
    h.work.list = vi.fn().mockResolvedValue({ cards: [workCard({ approval: APPROVAL })] })
    setViewportWidth(390)
    renderWithProviders(<CustomerAppServiceTracking />, {
      role: 'customer',
      route: '/customer-app/service-tracking',
    })

    expect(await screen.findByRole('button', { name: 'Review and approve' })).toBeInTheDocument()
    expect(screen.getByText('Awaiting your approval')).toBeInTheDocument()
  })

  it('draws the same composition on a wide viewport', async () => {
    setViewportWidth(1280)
    renderWithProviders(<CustomerAppServiceTracking />, {
      role: 'customer',
      route: '/customer-app/service-tracking',
    })
    await expectTrackingComposition()
  })
})

describe('the customer app’s phone layouts keep their states', () => {
  it('shows the loading state under the greeting', async () => {
    h.rows.vehicles = []
    h.rows.jobs = []
    h.rows.appointments = []
    setViewportWidth(390)
    renderWithProviders(<CustomerAppHome />, { role: 'customer', route: '/customer-app/home' })

    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.getByText('Welcome back')).toBeInTheDocument()
  })

  it('shows the error state under the greeting, with a retry', async () => {
    h.fail.jobs = new Error('jobs down')
    setViewportWidth(390)
    renderWithProviders(<CustomerAppHome />, { role: 'customer', route: '/customer-app/home' })

    expect(await screen.findByText('jobs down')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Retry/ })).toBeInTheDocument()
    expect(screen.getByText('Welcome back')).toBeInTheDocument()
  })
})
