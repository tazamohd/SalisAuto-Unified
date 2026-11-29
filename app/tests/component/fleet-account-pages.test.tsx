import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { FleetContract } from '@/screens/registry/FleetContract'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { FleetPlan } from '@/screens/registry/FleetPlan'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { FleetInvoice } from '@/screens/registry/FleetInvoice'

/** The fleet account and its two pages, as ported to the workshop-flow boards
 *  (`FleetAccount`, `FleetPlan`, `FleetInvoice`).
 *
 *  What is pinned here is what the port added: the account's spending figures
 *  and balance are the server's `GET /vehicle-costs?fleetId=` answer, shown and
 *  never summed; the statement reads the month the user picked and shows the
 *  server's totals rather than adding its rows up; a role without the four
 *  grants the report needs is told so instead of shown a failure; and the
 *  plan ends on its confirmation only when every vehicle was booked. The
 *  pre-port behaviour of the account (terms, renew, the vehicle join) stays
 *  pinned in `crm-lead-fleet-detail.test.tsx`. */

const FLEET_ID = '01HQ8ZK3M4N5P6R7S8T9V0FLT0'

const h = vi.hoisted(() => ({
  state: {
    fleets: [] as Record<string, unknown>[],
    customers: [] as Record<string, unknown>[],
    vehicles: [] as Record<string, unknown>[],
    serviceBays: [] as Record<string, unknown>[],
  },
  report: vi.fn(),
  forVehicle: vi.fn(),
  create: vi.fn(),
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const rowsOf = (key: string) => (h.state as unknown as Record<string, Record<string, unknown>[]>)[key] ?? []
  const collection = (key: string) => ({
    async list() {
      const rows = rowsOf(key)
      return { rows, page: { page: 1, pageSize: rows.length || 1, total: rows.length, totalPages: 1 } }
    },
    async get(id: string) {
      const row = rowsOf(key).find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create(input: Record<string, unknown>) {
      return h.create(key, input)
    },
  })
  return {
    ...actual,
    isLive: false,
    repository: new Proxy({}, { get: (_t, key: string) => collection(key) }),
    vehicleCostApi: { report: h.report, exportCsv: vi.fn() },
    maintenanceApi: { forVehicle: h.forVehicle },
  }
})

const { FleetInvoice } = await import('@/screens/registry/FleetInvoice')
const { monthWindow } = await import('@/screens/registry/fleet-account')

/** Totals that are deliberately NOT the sum of the rows: a screen that added
 *  its rows up would show 1,500.00, not the server's 9,999.99. */
function costReport() {
  const vehicle = (plate: string, workHalalas: number, invoices: number) => ({
    vehicleId: `V-${plate}`,
    plate,
    makeModel: 'Toyota Hiace 2023',
    customerId: 'CUST1',
    customerName: 'Nasser Al-Harbi',
    fleetId: FLEET_ID,
    fleetName: 'Riyadh Logistics Co.',
    jobCards: 1,
    invoices,
    workHalalas,
  })
  return {
    range: { from: null, to: null },
    vehicles: [vehicle('RUH 7788', 100_000, 1), vehicle('RUH 7789', 50_000, 2), vehicle('RUH 0000', 0, 0)],
    vehiclesTruncated: false,
    vehicleCount: 3,
    fleets: [{ fleetId: FLEET_ID, costPerKmHalalas: 11 }],
    fleetsTruncated: false,
    fleetCount: 1,
    totals: {
      invoices: 3,
      workSubtotalHalalas: 869_564,
      workDiscountHalalas: 0,
      workTaxHalalas: 130_435,
      workHalalas: 999_999,
      paidHalalas: 158_000,
      creditAppliedHalalas: 0,
      outstandingHalalas: 841_999,
    },
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  h.state.fleets = [
    {
      _id: FLEET_ID,
      _version: 1,
      name: 'Riyadh Logistics Co.',
      vehicles: 24,
      active: 6,
      contract: 'active',
      contact: 'Sara Al-Otaibi',
    },
  ]
  h.state.customers = [{ _id: 'CUST1', name: 'Nasser Al-Harbi', fleetId: FLEET_ID }]
  h.state.vehicles = [
    { _id: 'V1', plate: 'RUH 7788', make: 'Toyota Hiace 2023', owner: 'Nasser Al-Harbi', customerId: 'CUST1', mileage: '18,000 km', status: 'active' },
    { _id: 'V2', plate: 'RUH 7789', make: 'Toyota Hiace 2023', owner: 'Nasser Al-Harbi', customerId: 'CUST1', mileage: '9,000 km', status: 'active' },
  ]
  h.state.serviceBays = [{ name: 'Bay 1', status: 'active' }]
  h.report.mockResolvedValue(costReport())
  h.forVehicle.mockImplementation(async (vehicleId: string) => ({
    vehicleId,
    vehicleType: null,
    today: '2026-11-07',
    rows: [{ _id: `S-${vehicleId}`, vehicleId, templateName: 'Oil change', status: 'due', dueKm: 20_000, dueDate: '2026-11-01' }],
  }))
  h.create.mockResolvedValue({ _id: 'NEW', _version: 1 })
})

describe('monthWindow', () => {
  it('turns a month into its first and last day, short months included', () => {
    expect(monthWindow('2026-02')).toEqual({ from: '2026-02-01', to: '2026-02-28' })
    expect(monthWindow('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
    expect(monthWindow('2026-11')).toEqual({ from: '2026-11-01', to: '2026-11-30' })
  })
})

describe('FleetAccount (FleetContract)', () => {
  it('links its two pages by the fleet id', async () => {
    renderWithProviders(<FleetContract />, { route: `/fleet-contract?id=${FLEET_ID}`, role: 'owner' })
    await screen.findByRole('heading', { name: 'Riyadh Logistics Co.' })

    expect(screen.getByRole('link', { name: 'Plan maintenance' })).toHaveAttribute('href', `/fleet-plan?id=${FLEET_ID}`)
    for (const link of screen.getAllByRole('link', { name: 'Monthly statement' })) {
      expect(link).toHaveAttribute('href', `/fleet-invoice?id=${FLEET_ID}`)
    }
  })

  it('shows the server’s balance and cost per km for this fleet, read with its id', async () => {
    renderWithProviders(<FleetContract />, { route: `/fleet-contract?id=${FLEET_ID}`, role: 'owner' })
    await screen.findByRole('heading', { name: 'Riyadh Logistics Co.' })

    const balance = await screen.findByLabelText('Balance due')
    await waitFor(() => expect(within(balance).getByText(/8,419\.99/)).toBeInTheDocument())
    expect(screen.getByText(/0\.11/)).toBeInTheDocument()
    expect(h.report).toHaveBeenCalledWith(expect.objectContaining({ fleetId: FLEET_ID }))
  })

  it('tells a role without the four grants why there is no spending, and never asks', async () => {
    renderWithProviders(<FleetContract />, { route: `/fleet-contract?id=${FLEET_ID}`, role: 'technician' })
    await screen.findByRole('heading', { name: 'Riyadh Logistics Co.' })

    expect(screen.getByText('Your role cannot see this fleet’s spending.')).toBeInTheDocument()
    expect(h.report).not.toHaveBeenCalled()
  })
})

describe('FleetInvoice', () => {
  it('reads the picked month for this fleet and shows the server’s totals, not a sum of its rows', async () => {
    renderWithProviders(<FleetInvoice />, { route: `/fleet-invoice?id=${FLEET_ID}`, role: 'owner' })
    await screen.findByRole('heading', { level: 1, name: 'Monthly statement' })

    expect(await screen.findByText('Statement total')).toBeInTheDocument()
    expect(screen.getAllByText(/9,999\.99/).length).toBeGreaterThan(0)
    expect(screen.queryByText(/^1,500\.00/)).not.toBeInTheDocument()
    // A vehicle with nothing invoiced in the month is not a statement line.
    expect(screen.queryByText('RUH 0000')).not.toBeInTheDocument()
    expect(screen.getByText('RUH 7788')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Month'), { target: { value: '2026-02' } })
    await waitFor(() =>
      expect(h.report).toHaveBeenLastCalledWith({ from: '2026-02-01', to: '2026-02-28', fleetId: FLEET_ID }),
    )
  })

  it('offers no consolidated issue it cannot make', async () => {
    renderWithProviders(<FleetInvoice />, { route: `/fleet-invoice?id=${FLEET_ID}`, role: 'owner' })
    await screen.findByText('Statement total')

    expect(screen.getByText(/One consolidated invoice against the client’s purchase order cannot be issued from here/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Issue/ })).not.toBeInTheDocument()
  })

  it('says so when nothing was invoiced in the month', async () => {
    const empty = costReport()
    empty.vehicles = []
    empty.totals = { ...empty.totals, invoices: 0 }
    h.report.mockResolvedValue(empty)
    renderWithProviders(<FleetInvoice />, { route: `/fleet-invoice?id=${FLEET_ID}`, role: 'owner' })

    expect(await screen.findByText('Nothing invoiced this month')).toBeInTheDocument()
  })

  it('shows a failure with a retry, not an empty month', async () => {
    h.report.mockRejectedValue(new Error('The server could not be reached.'))
    renderWithProviders(<FleetInvoice />, { route: `/fleet-invoice?id=${FLEET_ID}`, role: 'owner' })

    expect(await screen.findByRole('alert')).toHaveTextContent('The server could not be reached.')
    expect(screen.getByRole('button', { name: /Retry/ })).toBeInTheDocument()
    expect(screen.queryByText('Nothing invoiced this month')).not.toBeInTheDocument()
  })

  it('refuses a role that cannot read the report without calling it', async () => {
    renderWithProviders(<FleetInvoice />, { route: `/fleet-invoice?id=${FLEET_ID}`, role: 'technician' })

    expect(await screen.findByText(/Your role cannot read all four/)).toBeInTheDocument()
    expect(h.report).not.toHaveBeenCalled()
  })

  it('says which fleet is missing when the link names none', async () => {
    renderWithProviders(<FleetInvoice />, { route: '/fleet-invoice?id=nobody', role: 'owner' })
    expect(await screen.findByText('Fleet not found')).toBeInTheDocument()
  })
})

describe('FleetPlan', () => {
  it('frames bulk maintenance under the fleet, with the way back to its account', async () => {
    renderWithProviders(<FleetPlan />, { route: `/fleet-plan?id=${FLEET_ID}`, role: 'owner' })

    expect(await screen.findByRole('heading', { level: 1, name: 'Bulk maintenance' })).toBeInTheDocument()
    // The crumb names the fleet once its row has loaded.
    await screen.findByRole('link', { name: 'Riyadh Logistics Co.' })
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(within(crumbs).getByRole('link', { name: 'Riyadh Logistics Co.' })).toHaveAttribute(
      'href',
      `/fleet-contract?id=${FLEET_ID}`,
    )
    expect(await screen.findByRole('checkbox', { name: 'Select RUH 7788' })).toBeInTheDocument()
  })

  it('ends on the confirmation only when every vehicle was booked', async () => {
    renderWithProviders(<FleetPlan />, { route: `/fleet-plan?id=${FLEET_ID}`, role: 'owner' })
    await screen.findAllByText('Oil change')

    fireEvent.click(screen.getByRole('button', { name: 'Choose due and overdue' }))
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-11-20' } })
    fireEvent.change(screen.getByLabelText('Bay'), { target: { value: 'Bay 1' } })
    fireEvent.click(screen.getByRole('button', { name: /Book appointments/ }))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Book appointments' }))

    // The toast and the loading regions are live regions too; the
    // confirmation is the one that holds the outcome.
    const found = (await screen.findByText('appointments booked')).closest<HTMLElement>('[role="status"]')
    expect(found).not.toBeNull()
    const status = found as HTMLElement
    expect(within(status).getByText(/2026-11-20 · 9:00 AM – 11:00 AM · Bay 1/)).toBeInTheDocument()
    expect(within(status).getByRole('link', { name: 'Fleet account' })).toHaveAttribute('href', `/fleet-contract?id=${FLEET_ID}`)
    expect(h.create).toHaveBeenCalledTimes(2)
  })

  it('keeps the form and lists the refusal when one vehicle could not be booked', async () => {
    h.create.mockResolvedValueOnce({ _id: 'A1', _version: 1 }).mockRejectedValueOnce(new Error('Bay 1 is taken at that time.'))
    renderWithProviders(<FleetPlan />, { route: `/fleet-plan?id=${FLEET_ID}`, role: 'owner' })
    await screen.findAllByText('Oil change')

    fireEvent.click(screen.getByRole('button', { name: 'Choose due and overdue' }))
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-11-20' } })
    fireEvent.change(screen.getByLabelText('Bay'), { target: { value: 'Bay 1' } })
    fireEvent.click(screen.getByRole('button', { name: /Book appointments/ }))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Book appointments' }))

    expect(await screen.findByText('Bay 1 is taken at that time.')).toBeInTheDocument()
    expect(screen.queryByText('appointments booked')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Book appointments/ })).toBeInTheDocument()
  })
})
