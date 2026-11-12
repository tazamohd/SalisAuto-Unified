import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'

/** `CustomerDetail` and `VehicleDetail` against the data they actually join.
 *
 *  Both are designed screens with a separate `.Mobile.dc.html`, so the phone
 *  assertions are not "does it still fit" — they check that the phone screen
 *  shows the different set of things its own design shows. */

const CUSTOMER_ID = '01HQ8ZK3M4N5P6R7S8T9V0WXYZ'
const VEHICLE_ID = '01HQ8ZK3M4N5P6R7S8T9V0WXY1'

const h = vi.hoisted(() => ({
  state: {
    customers: [] as Record<string, unknown>[],
    vehicles: [] as Record<string, unknown>[],
    jobs: [] as Record<string, unknown>[],
    invoices: [] as Record<string, unknown>[],
    appointments: [] as Record<string, unknown>[],
    estimates: [] as Record<string, unknown>[],
    deleted: [] as string[],
    failList: false,
  },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const { state } = h
  const rowsOf = (key: string) =>
    (state as unknown as Record<string, Record<string, unknown>[]>)[key] ?? []

  const collection = (key: string) => ({
    async list() {
      if (state.failList) {
        throw new actual.RepositoryError('network', 'The server could not be reached.')
      }
      const rows = rowsOf(key)
      return { rows, page: { page: 1, pageSize: rows.length || 1, total: rows.length, totalPages: 1 } }
    },
    async get(id: string) {
      /* The detail screens fetch their record by id (DEF-002), so "the server
       * could not be reached" has to fail that read too, not only the list. */
      if (state.failList) {
        throw new actual.RepositoryError('network', 'The server could not be reached.')
      }
      const row = rowsOf(key).find((r) => r._id === id)
      if (!row) throw new actual.RepositoryError('not_found', 'No record.')
      return row
    },
    async create(input: Record<string, unknown>) {
      return { ...input, _id: 'NEW', _version: 1 }
    },
    async update(id: string, patch: Record<string, unknown>) {
      const row = rowsOf(key).find((r) => r._id === id)
      Object.assign(row ?? {}, patch)
      return row
    },
    async delete(id: string) {
      state.deleted.push(id)
      const rows = rowsOf(key)
      const at = rows.findIndex((r) => r._id === id)
      if (at >= 0) rows.splice(at, 1)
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

const { CustomerDetail } = await import('@/screens/registry/CustomerDetail')
const { VehicleDetail } = await import('@/screens/registry/VehicleDetail')

beforeEach(() => {
  h.state.failList = false
  h.state.deleted = []
  h.state.customers = [
    {
      _id: CUSTOMER_ID,
      _version: 1,
      _createdAt: '2024-03-11T09:00:00.000Z',
      name: 'Ahmed Al-Rashid',
      phone: '+966 55 210 4471',
      email: 'ahmed@email.com',
      type: 'individual',
      vehicles: 2,
      spent: '12,840 SAR',
      last: '2 weeks ago',
    },
  ]
  h.state.vehicles = [
    {
      _id: VEHICLE_ID,
      _version: 1,
      plate: 'RUH 4821',
      make: 'Toyota Camry 2022',
      owner: 'Ahmed Al-Rashid',
      mileage: '42,180 km',
      mileageKm: 42180,
      last: '2 weeks ago',
      status: 'service',
      customerId: CUSTOMER_ID,
      vin: '6T1BF1FK5CX123456',
    },
  ]
  h.state.jobs = [
    { id: 'A3F8B2C1', cust: 'Ahmed Al-Rashid', veh: 'Toyota Camry 2022', svc: 'maintenance', st: 'in_progress', pr: 'medium' },
  ]
  h.state.invoices = [
    { id: 'INV-2026-0142', cust: 'Ahmed Al-Rashid', amount: '1,840 SAR', due: 'Jul 28, 2026', status: 'unpaid' },
  ]
  h.state.appointments = []
  h.state.estimates = [
    { id: 'EST-0231', cust: 'Ahmed Al-Rashid', veh: 'Toyota Camry 2022', amount: '1,250 SAR', status: 'draft' },
  ]
})

const at = (route: string) => ({ route, role: 'owner' as const })

describe('CustomerDetail', () => {
  it('renders the profile, the four figures, the tabs and the vehicles the board draws', async () => {
    renderWithProviders(<CustomerDetail />, at(`/customer-detail?id=${CUSTOMER_ID}`))

    expect(await screen.findByRole('heading', { level: 1, name: 'Ahmed Al-Rashid' })).toBeInTheDocument()
    expect(screen.getByText(/ahmed@email\.com/)).toBeInTheDocument()
    // Customer since comes from the record's own creation timestamp.
    expect(screen.getByText(/Customer since Mar 2024/)).toBeInTheDocument()
    // Call dials the record's own number.
    expect(screen.getByRole('link', { name: /Call/ })).toHaveAttribute('href', 'tel:+966552104471')
    // The one orange action starts a job card at check-in.
    expect(screen.getByRole('link', { name: /New job card/ })).toHaveAttribute('href', '/workshop-check-in')

    // The figures, from the joined records: one job card, the row's lifetime
    // spend, and the one unpaid invoice as both the average and the balance.
    const summary = screen.getByRole('region', { name: 'Summary' })
    expect(within(summary).getByText('Visits').nextSibling).toHaveTextContent('1')
    expect(within(summary).getByText('Lifetime').nextSibling).toHaveTextContent('12,840.00')
    expect(within(summary).getByText('Avg ticket').nextSibling).toHaveTextContent('1,840.00')
    expect(within(summary).getByText('Balance due').nextSibling).toHaveTextContent('1,840.00')

    // The vehicle is joined by owner and is a link to its own detail page.
    expect(screen.getByRole('link', { name: /Toyota Camry 2022/ })).toHaveAttribute(
      'href',
      '/vehicle-detail?plate=RUH%204821',
    )

    // Three tabs — the board's internal-notes tab has no table behind it.
    const tabs = within(screen.getByRole('tablist')).getAllByRole('tab')
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Activity', 'Invoices', 'Bookings'])
    expect(screen.queryByRole('tab', { name: /Notes/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('lists real job cards and invoices as activity, never notes made from them', async () => {
    renderWithProviders(<CustomerDetail />, at(`/customer-detail?id=${CUSTOMER_ID}`))
    await screen.findByRole('heading', { level: 1, name: 'Ahmed Al-Rashid' })

    const activity = screen.getByRole('tabpanel')
    expect(within(activity).getByText('A3F8B2C1')).toBeInTheDocument()
    expect(within(activity).getByText('INV-2026-0142')).toBeInTheDocument()
    // Each line links to the record it is about.
    const links = within(activity).getAllByRole('link').map((link) => link.getAttribute('href'))
    expect(links).toEqual(expect.arrayContaining(['/job-detail?id=A3F8B2C1', '/invoice-detail?id=INV-2026-0142']))
  })

  it('switches to the invoices and bookings tabs', async () => {
    const user = userEvent.setup()
    h.state.appointments = [
      { _id: 'APT1', time: '9:00 AM', cust: 'Ahmed Al-Rashid', veh: 'Toyota Camry 2022', plate: 'RUH 4821', svc: 'Maintenance', status: 'confirmed', customerId: CUSTOMER_ID, scheduledDate: '2026-08-02' },
      { _id: 'APT2', time: '10:30 AM', cust: 'Layla Al-Sulaiman', veh: 'GMC Yukon 2023', plate: 'RUH 2207', svc: 'Inspection', status: 'awaiting' },
    ]
    renderWithProviders(<CustomerDetail />, at(`/customer-detail?id=${CUSTOMER_ID}`))
    await screen.findByRole('heading', { level: 1, name: 'Ahmed Al-Rashid' })

    await user.click(screen.getByRole('tab', { name: 'Invoices' }))
    const invoices = screen.getByRole('tabpanel')
    expect(within(invoices).getByRole('link', { name: /INV-2026-0142/ })).toBeInTheDocument()
    expect(within(invoices).getByText('Unpaid')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Bookings' }))
    const bookings = screen.getByRole('tabpanel')
    // Only this customer's booking, never another customer's.
    expect(within(bookings).getByText('Maintenance · Toyota Camry 2022')).toBeInTheDocument()
    expect(within(bookings).getByText('Confirmed')).toBeInTheDocument()
    expect(within(bookings).queryByText(/GMC Yukon/)).not.toBeInTheDocument()
    expect(within(bookings).getByRole('button', { name: /Book Appointment/ })).toBeInTheDocument()
  })

  it('says so when a tab has nothing in it', async () => {
    const user = userEvent.setup()
    h.state.jobs = []
    h.state.invoices = []
    renderWithProviders(<CustomerDetail />, at(`/customer-detail?id=${CUSTOMER_ID}`))
    await screen.findByRole('heading', { level: 1, name: 'Ahmed Al-Rashid' })

    expect(await screen.findByText('No activity yet')).toBeInTheDocument()
    // No issued invoice: there is no average ticket to show.
    const summary = screen.getByRole('region', { name: 'Summary' })
    expect(within(summary).getByText('Avg ticket').nextSibling).toHaveTextContent('—')
    await user.click(screen.getByRole('tab', { name: 'Invoices' }))
    expect(screen.getByText('No invoices yet')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Bookings' }))
    expect(screen.getByText('No bookings for this customer.')).toBeInTheDocument()
  })

  it('falls back to a query by name, as the registry links do', async () => {
    renderWithProviders(<CustomerDetail />, at('/customer-detail?name=Ahmed%20Al-Rashid'))
    expect(await screen.findByRole('heading', { level: 1, name: 'Ahmed Al-Rashid' })).toBeInTheDocument()
  })

  it('says so when the link names nobody', async () => {
    renderWithProviders(<CustomerDetail />, at('/customer-detail?id=nobody'))
    expect(await screen.findByText('Customer not found')).toBeInTheDocument()
  })

  it('offers a retry when the load fails', async () => {
    h.state.failList = true
    renderWithProviders(<CustomerDetail />, at(`/customer-detail?id=${CUSTOMER_ID}`))
    expect(await screen.findByRole('button', { name: /Retry/ })).toBeInTheDocument()
  })

  it('shows the phone design at 390 — its own header, figures, vehicles and the job-card bar', async () => {
    renderWithProviders(<CustomerDetail />, at(`/customer-detail?id=${CUSTOMER_ID}`))
    await screen.findByRole('heading', { level: 1, name: 'Ahmed Al-Rashid' })

    act(() => setViewportWidth(390))
    const heading = await screen.findByRole('heading', { level: 1 })
    expect(heading).toHaveTextContent('Ahmed Al-Rashid')
    const header = heading.closest('header') as HTMLElement
    expect(within(header).getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/customers')
    expect(within(header).getByRole('link', { name: 'Call' })).toHaveAttribute('href', 'tel:+966552104471')
    expect(within(header).getByText('+966 55 210 4471')).toBeInTheDocument()

    expect(screen.getByRole('region', { name: 'Summary' })).toBeInTheDocument()
    expect(screen.getByText('Toyota Camry 2022')).toBeInTheDocument()
    expect(screen.getByRole('tablist')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /New job card/ })).toHaveAttribute('href', '/workshop-check-in')
  })

  it('redacts contact details for a technician rather than blanking them', async () => {
    renderWithProviders(<CustomerDetail />, {
      route: `/customer-detail?id=${CUSTOMER_ID}`,
      role: 'technician',
    })
    await screen.findByRole('heading', { level: 1, name: 'Ahmed Al-Rashid' })

    expect(screen.queryByText(/ahmed@email\.com/)).not.toBeInTheDocument()
    expect(screen.queryByText('+966 55 210 4471')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Call/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Edit/ })).not.toBeInTheDocument()
    expect(screen.getByText(/Read-only/)).toBeInTheDocument()
  })

  it('deletes from the profile after a confirmation that names the record', async () => {
    const user = userEvent.setup()
    renderWithProviders(<CustomerDetail />, at(`/customer-detail?id=${CUSTOMER_ID}`))
    await screen.findByRole('heading', { level: 1, name: 'Ahmed Al-Rashid' })

    await user.click(screen.getByRole('button', { name: /Delete/ }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Ahmed Al-Rashid')).toBeInTheDocument()
    // The count is the vehicles actually joined to this customer, not a guess.
    expect(dialog).toHaveTextContent('vehicles stay in the registry')

    await user.click(within(dialog).getByRole('button', { name: /^Delete$/ }))
    await waitFor(() => expect(h.state.deleted).toEqual([CUSTOMER_ID]))
  })

  it('opens the edit modal on the record', async () => {
    const user = userEvent.setup()
    renderWithProviders(<CustomerDetail />, at(`/customer-detail?id=${CUSTOMER_ID}`))
    await screen.findByRole('heading', { level: 1, name: 'Ahmed Al-Rashid' })

    await user.click(screen.getByRole('button', { name: /Edit/ }))
    expect(within(screen.getByRole('dialog')).getByLabelText(/Full Name/)).toHaveValue(
      'Ahmed Al-Rashid'
    )
  })

  it('translates its chrome and leaves the record own words alone', async () => {
    renderWithProviders(<CustomerDetail />, {
      route: `/customer-detail?id=${CUSTOMER_ID}`,
      role: 'owner',
      language: 'ar',
    })
    await screen.findByRole('heading', { level: 1, name: 'Ahmed Al-Rashid' })
    expect(screen.getByText('الزيارات')).toBeInTheDocument()
    expect(screen.getByText('الرصيد المستحق')).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'النشاط' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /بطاقة عمل جديدة/ })).toBeInTheDocument()
  })
})

describe('VehicleDetail', () => {
  it('leads with the make on desktop and carries the plate and VIN beneath', async () => {
    renderWithProviders(<VehicleDetail />, at(`/vehicle-detail?id=${VEHICLE_ID}`))

    expect(await screen.findByRole('heading', { name: 'Toyota Camry 2022' })).toBeInTheDocument()
    expect(screen.getByText('RUH 4821')).toBeInTheDocument()
    expect(screen.getByText('6T1BF1FK5CX123456')).toBeInTheDocument()
    expect(screen.getByText('In Service')).toBeInTheDocument()
    expect(screen.getByText('Odometer')).toBeInTheDocument()

    // Joined the way the mobile design joins them: jobs by make, estimates too.
    expect(screen.getByRole('link', { name: /A3F8B2C1/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /EST-0231/ })).toBeInTheDocument()
  })

  it('leads with the plate on a phone, and drops the estimates panel', async () => {
    renderWithProviders(<VehicleDetail />, at(`/vehicle-detail?id=${VEHICLE_ID}`))
    await screen.findByRole('heading', { name: 'Toyota Camry 2022' })

    act(() => setViewportWidth(390))
    const heading = screen.getByRole('heading', { level: 1 })
    expect(heading).toHaveTextContent('RUH 4821')
    expect(heading).toHaveAttribute('dir', 'ltr')
    expect(screen.getByText('Latest Job Cards')).toBeInTheDocument()
    expect(screen.queryByText('EST-0231')).not.toBeInTheDocument()
  })

  it('accepts the plate as the reference, as the registry links do', async () => {
    renderWithProviders(<VehicleDetail />, at('/vehicle-detail?plate=RUH%204821'))
    expect(await screen.findByRole('heading', { name: 'Toyota Camry 2022' })).toBeInTheDocument()
  })

  it('says so when the link names no vehicle', async () => {
    renderWithProviders(<VehicleDetail />, at('/vehicle-detail?id=nothing'))
    expect(await screen.findByText('Vehicle not found')).toBeInTheDocument()
  })

  it('shows an empty related panel with copy rather than a blank card', async () => {
    h.state.jobs = []
    h.state.estimates = []
    renderWithProviders(<VehicleDetail />, at(`/vehicle-detail?id=${VEHICLE_ID}`))
    await screen.findByRole('heading', { name: 'Toyota Camry 2022' })

    expect(screen.getByText('No job cards yet')).toBeInTheDocument()
    expect(screen.getByText('No estimates yet')).toBeInTheDocument()
  })

  it('gives an accountant a read-only vehicle', async () => {
    renderWithProviders(<VehicleDetail />, {
      route: `/vehicle-detail?id=${VEHICLE_ID}`,
      role: 'accountant',
    })
    await screen.findByRole('heading', { name: 'Toyota Camry 2022' })

    expect(screen.queryByRole('button', { name: /Edit/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument()
    expect(screen.getByText(/Read-only/)).toBeInTheDocument()
  })
})
