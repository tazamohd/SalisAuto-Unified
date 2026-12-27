import { useState, type ReactElement } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { arabic, renderWithProviders } from '../helpers/render'

/** API-043, the pages outside the workshop: renewing a contract, filing a
 *  rating, editing and deleting all act on the record on the screen. With a
 *  server behind them, these pages used to load the first record on file when
 *  opened with none.
 *
 *  Only the repository is a stand-in: the reads go through the app's own hooks,
 *  so a page that asked for "the first one" is caught asking. */
type Row = Record<string, unknown>
type Asked = { q?: string; page?: number; sort?: string; filter?: Record<string, string> } | undefined
const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
  asked: [] as { key: string; query: unknown }[],
  created: [] as Record<string, unknown>[],
  fail: false,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const page = (rows: unknown[], total = rows.length) => ({
    rows,
    page: { page: 1, pageSize: 25, total, totalPages: Math.max(1, Math.ceil(total / 25)) },
  })
  const collection = (key: string) => ({
    async list(query: Asked) {
      h.asked.push({ key, query })
      if (h.fail) throw new actual.RepositoryError('forbidden', 'Not for this role')
      const rows = (h.rows[key] ?? []).filter(
        (row) =>
          (!query?.q || Object.values(row).some((value) => String(value).includes(query.q!))) &&
          (!query?.filter?.status || !('st' in row) || row.st === query.filter.status),
      )
      const start = ((query?.page ?? 1) - 1) * 25
      return page(rows.slice(start, start + 25), rows.length)
    },
    async get(id: string) {
      const row = (h.rows[key] ?? []).find((candidate) => candidate._id === id || candidate.id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'None such')
      return row
    },
    async create(input: Row) {
      h.created.push({ key, ...input })
      return input
    },
  })
  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

const { FleetContract } = await import('@/screens/registry/FleetContract')
const { FleetPlan } = await import('@/screens/registry/FleetPlan')
const { FleetInvoice } = await import('@/screens/registry/FleetInvoice')
const { CustomerFeedback } = await import('@/screens/registry/CustomerFeedback')
const { CustomerDetail } = await import('@/screens/registry/CustomerDetail')
const { VehicleDetail } = await import('@/screens/registry/VehicleDetail')
const { DriverDetail } = await import('@/screens/registry/DriverDetail')
const { LeadDetail } = await import('@/screens/crm/LeadDetail')
const { SupplierBillDetail } = await import('@/screens/accounting/SupplierBillDetail')
const { PurchaseOrderDetail } = await import('@/screens/accounting/PurchaseOrderDetail')
const { useCollection } = await import('@/data/useCollection')
type Key = Parameters<typeof useCollection>[0]

const job = (n: number, st: string, extra: Row = {}) => ({
  _id: `01JOB${n}`, id: `JC-${n}`, cust: `Owner ${n}`, veh: 'Toyota Camry', svc: 'repair', st, pr: 'medium',
  _createdAt: `2026-01-${String(n).padStart(2, '0')}T08:00:00Z`, ...extra,
})

beforeEach(() => {
  h.asked = []
  h.created = []
  h.fail = false
  h.rows = {
    fleets: [
      { _id: '01FLT1', name: 'First Fleet', vehicles: 3, active: 1, contract: 'active' },
      { _id: '01FLT2', name: 'Second Fleet', vehicles: 5, active: 0, contract: 'renewal' },
    ],
    customers: [{ _id: '01CUS1', name: 'First Customer', type: 'individual', phone: '', email: '', vehicles: 1, spent: 'SAR 0', last: '' }],
    vehicles: [{ _id: '01VEH1', plate: 'RUH 1', make: 'First Car', owner: 'Someone', mileage: '1 km', status: 'active', last: '' }],
    drivers: [{ _id: '01DRV1', name: 'First Driver', licenceNumber: 'LIC-1', status: 'active' }],
    leads: [{ _id: '01LED1', name: 'First Lead', company: 'First Company', value: 'SAR 1', source: 'Referral', stage: 'new', date: '', score: 1 }],
    supplierBills: [{ _id: '01BIL1', number: 'First Bill', supplierName: 'First Supplier' }],
    purchaseOrders: [{ _id: '01POR1', number: 'First Order', supplierName: 'First Supplier' }],
    jobs: [job(1, 'in_progress'), job(2, 'completed'), job(3, 'delivered')],
  }
})

/** A list read by the page before this one, and left in the cache. */
function AfterTheList({ of, children }: { of: Key; children: ReactElement }) {
  const list = useCollection(of)
  const [moved, setMoved] = useState(false)
  if (moved) return children
  return <button disabled={!list.data} onClick={() => setMoved(true)}>Leave the list</button>
}

const PAGES: [string, ReactElement, string, Key, string, string, string][] = [
  ['fleet plan', <FleetPlan />, '/fleet-plan', 'fleets', 'No fleet chosen', 'Fleet not found', '/fleet-management'],
  ['fleet statement', <FleetInvoice />, '/fleet-invoice', 'fleets', 'No fleet chosen', 'Fleet not found', '/fleet-management'],
  ['customer', <CustomerDetail />, '/customer-detail', 'customers', 'No customer chosen', 'Customer not found', '/customers'],
  ['vehicle', <VehicleDetail />, '/vehicle-detail', 'vehicles', 'No vehicle chosen', 'Vehicle not found', '/vehicles'],
  ['driver', <DriverDetail />, '/driver-detail', 'drivers', 'No driver chosen', 'Driver not found', '/drivers'],
  ['lead', <LeadDetail />, '/lead-detail', 'leads', 'No lead chosen', 'Lead not found', '/lead-pipeline'],
  ['supplier bill', <SupplierBillDetail />, '/supplier-bill-detail', 'supplierBills', 'No supplier bill chosen', 'Supplier bill not found', '/accounts-payable'],
  ['purchase order', <PurchaseOrderDetail />, '/purchase-order-detail', 'purchaseOrders', 'No purchase order chosen', 'Purchase order not found', '/purchase-orders'],
]

describe.each(PAGES)('%s page', (_name, element, route, key, none, missing, list) => {
  it('opened with none chosen, says so, links to the list and offers nothing to act on', async () => {
    renderWithProviders(element, { route, role: 'owner' })
    const state = (await screen.findByText(none)).parentElement!
    expect(state.querySelector(`a[href="${list}"]`)).not.toBeNull()
    expect(h.asked).toEqual([])
    expect(screen.queryByText(/First /)).toBeNull()
    for (const action of [/Edit/, /Delete/, /Convert/, /Book/]) {
      expect(screen.queryByRole('button', { name: action })).toBeNull()
    }
  })

  it('does not show one that a list left behind', async () => {
    renderWithProviders(<AfterTheList of={key}>{element}</AfterTheList>, { route, role: 'owner' })
    const leave = await screen.findByRole('button', { name: 'Leave the list' })
    await waitFor(() => expect(leave).toBeEnabled())
    fireEvent.click(leave)
    expect(await screen.findByText(none)).toBeInTheDocument()
    expect(screen.queryByText(/First /)).toBeNull()
  })

  it('still says a link to a missing record is out of date', async () => {
    renderWithProviders(element, { route: `${route}?id=GONE-1`, role: 'owner' })
    expect(await screen.findByText(missing)).toBeInTheDocument()
    expect(screen.queryByText(none)).toBeNull()
  })

  it('reads in Arabic', async () => {
    expect(arabic(none)).not.toBe(none)
    renderWithProviders(element, { route, role: 'owner', language: 'ar' })
    expect(await screen.findByText(arabic(none))).toBeInTheDocument()
  })
})

describe('links that name a record another way', () => {
  it.each([
    ['customer', <CustomerDetail />, '/customer-detail?name=First%20Customer', /First Customer/],
    ['vehicle', <VehicleDetail />, '/vehicle-detail?plate=RUH%201', /First Car/],
    ['driver', <DriverDetail />, '/driver-detail?licence=LIC-1', /First Driver/],
    ['lead', <LeadDetail />, '/lead-detail?name=First%20Lead', /First Lead/],
    ['fleet', <FleetContract />, '/fleet-contract?name=Second%20Fleet', /Second Fleet/],
  ] as [string, ReactElement, string, RegExp][])('still opens the %s', async (_name, element, route, heading) => {
    renderWithProviders(element, { route, role: 'owner' })
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument()
  })
})

describe('fleet contract, opened with no fleet', () => {
  it('lists the fleets, each opening its own contract, and nothing to act on', async () => {
    renderWithProviders(<FleetContract />, { route: '/fleet-contract', role: 'owner' })
    expect(await screen.findByRole('link', { name: /First Fleet/ })).toHaveAttribute('href', '/fleet-contract?id=01FLT1')
    expect(screen.getByRole('link', { name: /Second Fleet/ })).toHaveAttribute('href', '/fleet-contract?id=01FLT2')
    expect(screen.queryByRole('button', { name: /Renew|Propose|Approve|Reject|Decide/ })).toBeNull()
  })

  it('opens the fleet picked', async () => {
    renderWithProviders(<FleetContract />, { route: '/fleet-contract', role: 'owner' })
    fireEvent.click(await screen.findByRole('link', { name: /Second Fleet/ }))
    expect(await screen.findByRole('button', { name: /Renew Contract/ })).toBeInTheDocument()
    expect(screen.queryByText('First Fleet')).toBeNull()
  })

  it('pages and searches on the server', async () => {
    h.rows.fleets = Array.from({ length: 30 }, (_, i) => ({ _id: `F${i}`, name: `Fleet ${i}`, vehicles: 1, active: 0, contract: 'active' }))
    renderWithProviders(<FleetContract />, { route: '/fleet-contract', role: 'owner' })
    await screen.findByRole('link', { name: /Fleet 0/ })
    expect(screen.queryByRole('link', { name: /Fleet 29/ })).toBeNull()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search fleet accounts' }), { target: { value: 'Fleet 29' } })
    expect(await screen.findByRole('link', { name: /Fleet 29/ })).toBeInTheDocument()
  })

  it('reads in Arabic', async () => {
    renderWithProviders(<FleetContract />, { route: '/fleet-contract', role: 'owner', language: 'ar' })
    expect(await screen.findByText(arabic('Choose a fleet account'))).toBeInTheDocument()
    expect(arabic('Choose a fleet account')).not.toBe('Choose a fleet account')
  })
})

describe('customer feedback, opened with no job card', () => {
  const open = (language?: 'ar') =>
    renderWithProviders(<CustomerFeedback />, { route: '/customer-feedback', role: 'owner', language })

  it('lists the finished cards, newest first, with no form to submit', async () => {
    open()
    const links = await screen.findAllByRole('link', { name: /JC-/ })
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/customer-feedback?job=JC-3',
      '/customer-feedback?job=JC-2',
    ])
    expect(screen.queryByRole('button', { name: /Submit Feedback/ })).toBeNull()
    /* Never the unfiltered list, whose first row used to take the rating. */
    expect(h.asked.map(({ query }) => (query as Asked)?.filter?.status).sort()).toEqual(['completed', 'delivered'])
  })

  it('does not rate a card that a list left behind', async () => {
    renderWithProviders(<AfterTheList of="jobs"><CustomerFeedback /></AfterTheList>, { route: '/customer-feedback', role: 'owner' })
    const leave = await screen.findByRole('button', { name: 'Leave the list' })
    await waitFor(() => expect(leave).toBeEnabled())
    fireEvent.click(leave)
    expect(await screen.findByText('Choose the job card to rate')).toBeInTheDocument()
    expect(screen.queryByText(/JC-1\b/)).toBeNull()
    expect(screen.queryByRole('button', { name: /Submit Feedback/ })).toBeNull()
  })

  it('files the rating against the card picked', async () => {
    open()
    fireEvent.click(await screen.findByRole('link', { name: /JC-2/ }))
    fireEvent.click(await screen.findByRole('radio', { name: '4 stars' }))
    fireEvent.click(screen.getByRole('button', { name: /Submit Feedback/ }))
    expect(await screen.findByText('Thank you for your feedback')).toBeInTheDocument()
    expect(h.created).toEqual([expect.objectContaining({ key: 'feedback', rating: 4, jobCardId: '01JOB2', customerName: 'Owner 2' })])
  })

  it('says when older cards are not listed, and finds one by searching', async () => {
    h.rows.jobs = Array.from({ length: 30 }, (_, i) => job(i + 1, 'delivered'))
    open()
    expect(await screen.findByText(/Only the latest job cards are listed/)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /JC-30/ })).toBeNull()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search finished job cards' }), { target: { value: 'JC-30' } })
    expect(await screen.findByRole('link', { name: /JC-30/ })).toBeInTheDocument()
  })

  it('says a link to a missing card is out of date', async () => {
    renderWithProviders(<CustomerFeedback />, { route: '/customer-feedback?job=GONE', role: 'owner' })
    expect(await screen.findByText('Job card not found')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Submit Feedback/ })).toBeNull()
  })

  it('says so when the cards could not be read', async () => {
    h.fail = true
    open()
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeInTheDocument()
  })

  it('reads in Arabic', async () => {
    open('ar')
    expect(await screen.findByText(arabic('Choose the job card to rate'))).toBeInTheDocument()
    expect(arabic('Choose the job card to rate')).not.toBe('Choose the job card to rate')
  })
})
