import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { CustomerDetail } from '@/screens/registry/CustomerDetail'

/** `CustomerDetail` and `VehicleDetail` against the data they actually join.
 *
 *  Both are designed screens with a separate `.Mobile.dc.html`, so the phone
 *  assertions are not "does it still fit" — they check that the phone screen
 *  shows the different set of things its own design shows. */

const CUSTOMER_ID = '01HQ8ZK3M4N5P6R7S8T9V0WXYZ'
const VEHICLE_ID = '01HQ8ZK3M4N5P6R7S8T9V0WXY1'
/** The vehicle's owner is the customer above, joined by id. */
const VEHICLE_OWNER_ID = CUSTOMER_ID

const h = vi.hoisted(() => ({
  state: {
    customers: [] as Record<string, unknown>[],
    vehicles: [] as Record<string, unknown>[],
    jobs: [] as Record<string, unknown>[],
    invoices: [] as Record<string, unknown>[],
    appointments: [] as Record<string, unknown>[],
    estimates: [] as Record<string, unknown>[],
    declinedJobs: [] as Record<string, unknown>[],
    callLogs: [] as Record<string, unknown>[],
    workLineCalls: [] as string[],
    deleted: [] as string[],
    failList: false,
    failJobs: false,
  },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const { state } = h
  const rowsOf = (key: string) =>
    (state as unknown as Record<string, Record<string, unknown>[]>)[key] ?? []

  const collection = (key: string) => ({
    async list(query?: { page?: number; pageSize?: number }) {
      if (state.failList || (state.failJobs && key === 'jobs')) {
        throw new actual.RepositoryError('network', 'The server could not be reached.')
      }
      const all = rowsOf(key)
      const page = query?.page ?? 1
      const pageSize = query?.pageSize ?? (all.length || 1)
      const rows = all.slice((page - 1) * pageSize, page * pageSize)
      return { rows, page: { page, pageSize, total: all.length, totalPages: Math.max(1, Math.ceil(all.length / pageSize)) } }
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

/* No reminders are set here; `vehicle-profile-actions` covers them. */
vi.mock('@/data/vehicle-profile', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/vehicle-profile')>()),
  fetchVehicleReminders: async () => [],
}))

/* The vehicle profile's history rows read a job card's approved lines when
 * opened. The repository mock above says the build is live, so the read is
 * answered here rather than by a network call. */
vi.mock('@/screens/workshop/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/workshop/api')>()
  return {
    ...actual,
    fetchWorkLines: async (code: string) => {
      h.state.workLineCalls.push(code)
      return {
        jobCardId: code,
        stage: 'repair',
        rows: [
          { lineId: 'L1', estimateId: 'E1', estimateCode: 'EST-0231', description: 'Oil filter', descriptionAr: null, kind: 'part', qty: 1, done: true, doneAt: null, doneBy: null, doneByName: null, note: null },
          { lineId: 'L2', estimateId: 'E1', estimateCode: 'EST-0231', description: 'Front brake pads', descriptionAr: null, kind: 'part', qty: 2, done: false, doneAt: null, doneBy: null, doneByName: null, note: null },
        ],
      }
    },
  }
})

const { CustomerDetail } = await import('@/screens/registry/CustomerDetail')
const { VehicleDetail } = await import('@/screens/registry/VehicleDetail')

beforeEach(() => {
  h.state.failList = false
  h.state.failJobs = false
  h.state.deleted = []
  h.state.declinedJobs = []
  h.state.workLineCalls = []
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
  it('keeps the calls tab from a role without the call log', async () => {
    renderWithProviders(<CustomerDetail />, { route: `/customer-detail?id=${CUSTOMER_ID}`, role: 'accountant' })
    await screen.findByRole('tab', { name: 'Bookings' })
    expect(screen.queryByRole('tab', { name: 'Calls' })).toBeNull()
  })

  it('lists the calls logged with this customer', async () => {
    const call = { direction: 'inbound', phone: '0552104471', agentName: 'Noura', startedAt: '2026-09-20T08:00:00.000Z', notes: 'Asked about brakes', followUpDue: '2026-09-21', status: 'resolved' }
    h.state.callLogs = [{ ...call, _id: 'CALL1', code: 'CALL-2026-0001', customerId: CUSTOMER_ID }]
    renderWithProviders(<CustomerDetail />, at(`/customer-detail?id=${CUSTOMER_ID}`))
    await userEvent.click(await screen.findByRole('tab', { name: 'Calls' }))
    expect(await screen.findByText('Asked about brakes')).toBeInTheDocument()
    expect(screen.getByText(/Follow-up was due/)).toBeInTheDocument()
  })

  it('renders the profile, the four figures, the tabs and the vehicles the board draws', async () => {
    renderWithProviders(<CustomerDetail />, at(`/customer-detail?id=${CUSTOMER_ID}`))

    expect(await screen.findByRole('heading', { level: 1, name: 'Ahmed Al-Rashid' })).toBeInTheDocument()
    expect(screen.getByText(/ahmed@email\.com/)).toBeInTheDocument()
    // Customer since comes from the record's own creation timestamp.
    expect(screen.getByText(/Customer since Mar 2024/)).toBeInTheDocument()
    // Call dials the record's own number.
    expect(screen.getByRole('link', { name: /Call/ })).toHaveAttribute('href', 'tel:+966552104471')
    // The one orange action starts a job card in this customer's name.
    expect(screen.getByRole('button', { name: /New job card/ })).toBeInTheDocument()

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

    // The board's four tabs, then the customer's logged calls and their Accounting tab (finance F1-05).
    const tabs = within(screen.getByRole('tablist')).getAllByRole('tab')
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Activity', 'Invoices', 'Bookings', 'Notes', 'Calls', 'Accounting'])
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('has no Accounting tab for a role given none of its fields', async () => {
    renderWithProviders(<CustomerDetail />, { ...at(`/customer-detail?id=${CUSTOMER_ID}`), role: 'callcenter' })
    await screen.findByRole('heading', { level: 1, name: 'Ahmed Al-Rashid' })
    expect(screen.queryByRole('tab', { name: 'Accounting' })).toBeNull()
    expect(screen.getByRole('tab', { name: 'Calls' })).toBeInTheDocument()
  })

  it('lists real job cards and invoices as activity, never notes made from them', async () => {
    renderWithProviders(<CustomerDetail />, at(`/customer-detail?id=${CUSTOMER_ID}`))
    await screen.findByRole('heading', { level: 1, name: 'Ahmed Al-Rashid' })

    const activity = screen.getByRole('tabpanel')
    expect(within(activity).getByText('A3F8B2C1')).toBeInTheDocument()
    expect(within(activity).getByText('INV-2026-0142')).toBeInTheDocument()
    // Each line links to the record it is about.
    const links = within(activity).getAllByRole('link').map((link) => link.getAttribute('href'))
    expect(links).toEqual(expect.arrayContaining(['/job-card-detail?id=A3F8B2C1', '/invoice-detail?id=INV-2026-0142']))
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

  it('shows the phone design at 390 — its title block under the shell bar, figures, vehicles and the job-card bar', async () => {
    renderWithProviders(<CustomerDetail />, at(`/customer-detail?id=${CUSTOMER_ID}`))
    await screen.findByRole('heading', { level: 1, name: 'Ahmed Al-Rashid' })

    act(() => setViewportWidth(390))
    const heading = await screen.findByRole('heading', { level: 1 })
    expect(heading).toHaveTextContent('Ahmed Al-Rashid')
    const header = heading.closest('header') as HTMLElement
    // The way back is the shell app bar's, so the title block draws no back
    // link of its own and stays the page's one h1.
    expect(within(header).queryByRole('link', { name: 'Back' })).toBeNull()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(within(header).getByRole('link', { name: 'Call' })).toHaveAttribute('href', 'tel:+966552104471')
    expect(within(header).getByText('+966 55 210 4471')).toBeInTheDocument()

    expect(screen.getByRole('region', { name: 'Summary' })).toBeInTheDocument()
    expect(screen.getByText('Toyota Camry 2022')).toBeInTheDocument()
    expect(screen.getByRole('tablist')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /New job card/ }))
    expect(within(await screen.findByRole('dialog')).getByRole('textbox', { name: /^Customer/ })).toHaveValue('Ahmed Al-Rashid')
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
    expect(screen.getByRole('button', { name: /بطاقة عمل جديدة/ })).toBeInTheDocument()
  })
})

describe('CustomerDetail beside a customer of the same name', () => {
  it('lists neither their job cards nor their cars', async () => {
    const other = '01HQ8ZK3M4N5P6R7S8T9V0OTHER'
    const job = { cust: 'Ahmed Al-Rashid', veh: 'Toyota Camry 2022', svc: 'maintenance', st: 'in_progress', pr: 'medium' }
    h.state.jobs = [
      { ...job, _id: 'J1', id: 'MINE0001', customerId: CUSTOMER_ID },
      { ...job, _id: 'J2', id: 'OTHER001', customerId: other },
    ]
    h.state.vehicles = [
      ...h.state.vehicles,
      { ...h.state.vehicles[0], _id: 'V2', plate: 'JED 9999', customerId: other },
    ]
    renderWithProviders(<CustomerDetail />, at(`/customer-detail?id=${CUSTOMER_ID}`))
    expect((await screen.findAllByText('MINE0001')).length).toBeGreaterThan(0)
    expect(screen.queryByText('OTHER001')).toBeNull()
    expect((await screen.findAllByText('RUH 4821')).length).toBeGreaterThan(0)
    expect(screen.queryByText('JED 9999')).toBeNull()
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

    // The breadcrumb runs Vehicles, the owner, the car; the owner is a link
    // to their profile by the record's own customer id.
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(within(crumbs).getByRole('link', { name: 'Ahmed Al-Rashid' })).toHaveAttribute(
      'href',
      `/customer-detail?id=${VEHICLE_OWNER_ID}`,
    )
    expect(screen.getByRole('button', { name: 'Transfer owner' })).toBeInTheDocument()
    // The one orange action opens the job card form with this owner filled in.
    await userEvent.click(screen.getByRole('button', { name: /New job card/ }))
    const form = await screen.findByRole('dialog')
    /* The card's customer box; the register picker beside it shows the same name. */
    expect(within(form).getByRole('textbox', { name: /^Customer/ })).toHaveValue('Ahmed Al-Rashid')
    await userEvent.click(within(form).getByRole('button', { name: 'Cancel' }))

    // Joined the way the board joins them: jobs by make, estimates too. The
    // history row is the board's disclosure, not a link.
    const row = screen.getByRole('button', { name: /A3F8B2C1/ })
    expect(row).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('link', { name: /EST-0231/ })).toBeInTheDocument()
  })

  it('opens a history row to the card’s approved work, its billed total and a link to the card', async () => {
    const user = userEvent.setup()
    h.state.jobs = [
      { _id: 'JOB-ULID-1', id: 'A3F8B2C1', cust: 'Ahmed Al-Rashid', veh: 'Toyota Camry 2022', svc: 'maintenance', st: 'completed', pr: 'medium', odometerKm: 48200 },
    ]
    h.state.invoices = [
      // Issued against the card: counted.
      { id: 'INV-1', cust: 'Ahmed Al-Rashid', amount: '1,546.75 SAR', due: '', status: 'paid', totalHalalas: 154675, jobCardId: 'JOB-ULID-1' },
      // A draft bills nobody: not counted.
      { id: 'INV-2', cust: 'Ahmed Al-Rashid', amount: '999.00 SAR', due: '', status: 'draft', totalHalalas: 99900, jobCardId: 'JOB-ULID-1' },
    ]
    renderWithProviders(<VehicleDetail />, at(`/vehicle-detail?id=${VEHICLE_ID}`))
    await screen.findByRole('heading', { level: 1, name: 'Toyota Camry 2022' })

    const row = await screen.findByRole('button', { name: /A3F8B2C1/ })
    await waitFor(() => expect(row).toHaveTextContent('1,546.75'))
    expect(row).not.toHaveTextContent('2,545.75')
    expect(row).toHaveTextContent('48,200 km')
    expect(screen.queryByRole('link', { name: 'Open job card' })).not.toBeInTheDocument()

    await user.click(row)
    expect(row).toHaveAttribute('aria-expanded', 'true')
    expect(await screen.findByText(/Oil filter/)).toBeInTheDocument()
    expect(screen.getByText(/Front brake pads/)).toBeInTheDocument()
    expect(h.state.workLineCalls).toEqual(['A3F8B2C1'])
    expect(screen.getByRole('link', { name: 'Open job card' })).toHaveAttribute('href', '/job-card-detail?id=A3F8B2C1')
  })

  it('shows deferred work still open for this car, and nothing for another car or a closed one', async () => {
    h.state.declinedJobs = [
      { _id: 'D1', estimateId: 'E1', vehicle: 'Toyota Camry 2022', customer: 'Ahmed Al-Rashid', description: 'Rear brake pads', valueHalalas: 46000, value: '460.00 SAR', status: 'declined', declinedAt: '2026-11-10T09:00:00.000Z', followUpDate: null },
      { _id: 'D2', estimateId: 'E1', vehicle: 'Toyota Camry 2022', customer: 'Ahmed Al-Rashid', description: 'Wiper blades', valueHalalas: 9000, value: '90.00 SAR', status: 'approved_later', declinedAt: null, followUpDate: null },
      { _id: 'D3', estimateId: 'E2', vehicle: 'Nissan Patrol 2021', customer: 'Ahmed Al-Rashid', description: 'Timing belt', valueHalalas: 120000, value: '1,200.00 SAR', status: 'declined', declinedAt: null, followUpDate: null },
    ]
    renderWithProviders(<VehicleDetail />, at(`/vehicle-detail?id=${VEHICLE_ID}`))
    await screen.findByRole('heading', { level: 1, name: 'Toyota Camry 2022' })

    const card = (await screen.findByRole('heading', { name: 'Deferred work' })).closest('div') as HTMLElement
    expect(within(card).getByText('Rear brake pads')).toBeInTheDocument()
    expect(within(card).getByText(/460\.00/)).toBeInTheDocument()
    expect(within(card).queryByText('Wiper blades')).not.toBeInTheDocument()
    expect(within(card).queryByText('Timing belt')).not.toBeInTheDocument()
  })

  it('leaves out another customer’s car of the same make, and keeps a linked card whose label changed', async () => {
    const other = '01HQ8ZK3M4N5P6R7S8T9V0OTHER'
    const job = (id: string, over: object) => ({
      _id: `ULID-${id}`, id, cust: 'Ahmed Al-Rashid', veh: 'Toyota Camry 2022', svc: 'maintenance', st: 'completed', pr: 'medium', ...over,
    })
    h.state.jobs = [
      job('MINE0001', { vehicleId: VEHICLE_ID, customerId: CUSTOMER_ID, veh: 'Camry (old label)' }),
      job('MINE0002', { vehicleId: null, customerId: CUSTOMER_ID }),
      // Another car, though the owner and the label match.
      job('OTHER001', { vehicleId: '01HQ8ZK3M4N5P6R7S8T9V0WXY2', customerId: CUSTOMER_ID }),
      // Another customer who shares the name as well as the make.
      job('OTHER002', { vehicleId: null, customerId: other }),
      job('OTHER003', { vehicleId: null, customerId: null, cust: 'Sara Nasser' }),
    ]
    const estimate = (id: string, over: object) => ({
      _id: `ULID-${id}`, id, cust: 'Ahmed Al-Rashid', veh: 'Toyota Camry 2022', amount: '100.00 SAR', status: 'sent', ...over,
    })
    h.state.estimates = [
      estimate('EST-MINE', { jobCardId: 'ULID-MINE0001', customerId: other }),
      estimate('EST-LOOSE', { jobCardId: null, customerId: CUSTOMER_ID }),
      estimate('EST-OTHER1', { jobCardId: 'ULID-OTHER001', customerId: CUSTOMER_ID }),
      estimate('EST-OTHER2', { jobCardId: null, customerId: other }),
    ]
    const declined = (estimateId: string, description: string) => ({
      _id: description, estimateId, vehicle: 'Toyota Camry 2022', customer: 'Ahmed Al-Rashid', description,
      jobCardId: `ULID-${estimateId === 'ULID-EST-MINE' ? 'MINE0001' : 'OTHER001'}`,
      valueHalalas: 100, status: 'declined', declinedAt: null, followUpDate: null,
    })
    h.state.declinedJobs = [declined('ULID-EST-MINE', 'My brakes'), declined('ULID-EST-OTHER1', 'Their belt')]
    renderWithProviders(<VehicleDetail />, at(`/vehicle-detail?id=${VEHICLE_ID}`))

    expect(await screen.findByRole('button', { name: /MINE0001/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /MINE0002/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /OTHER00/ })).toBeNull()
    expect(screen.getByRole('link', { name: /EST-MINE/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /EST-LOOSE/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /EST-OTHER/ })).toBeNull()
    expect(await screen.findByText('My brakes')).toBeInTheDocument()
    expect(screen.queryByText('Their belt')).toBeNull()
  })

  it('keeps an estimate whose job card is older than the first page of the history', async () => {
    const job = (id: string) => ({
      _id: `ULID-${id}`, id, cust: 'Ahmed Al-Rashid', veh: 'Toyota Camry 2022', svc: 'maintenance', st: 'completed', pr: 'medium', vehicleId: VEHICLE_ID, customerId: CUSTOMER_ID,
    })
    h.state.jobs = [...Array.from({ length: 200 }, (_, at) => job(`NEWER${at}`)), job('OLDEST01')]
    h.state.estimates = [
      { _id: 'ULID-EST-OLD', id: 'EST-OLD', cust: 'Ahmed Al-Rashid', veh: 'Toyota Camry 2022', amount: '100.00 SAR', status: 'sent', jobCardId: 'ULID-OLDEST01', customerId: CUSTOMER_ID },
    ]
    renderWithProviders(<VehicleDetail />, at(`/vehicle-detail?id=${VEHICLE_ID}`))
    expect(await screen.findByRole('link', { name: /EST-OLD/ })).toBeInTheDocument()
  })

  it('reports a history that could not be read instead of an empty one', async () => {
    h.state.failJobs = true
    renderWithProviders(<VehicleDetail />, at(`/vehicle-detail?id=${VEHICLE_ID}`))
    expect(await screen.findByText('The service history could not be loaded')).toBeInTheDocument()
    expect(screen.queryByText('No job cards yet')).toBeNull()
    expect(screen.queryByText('No estimates yet')).toBeNull()
  })

  it('draws no deferred-work card when nothing is deferred', async () => {
    renderWithProviders(<VehicleDetail />, at(`/vehicle-detail?id=${VEHICLE_ID}`))
    await screen.findByRole('heading', { level: 1, name: 'Toyota Camry 2022' })
    expect(screen.queryByText('Deferred work')).not.toBeInTheDocument()
  })

  it('shows the phone board at 390 — the make over plate and owner, the VIN card and the job-card bar', async () => {
    renderWithProviders(<VehicleDetail />, at(`/vehicle-detail?id=${VEHICLE_ID}`))
    await screen.findByRole('heading', { name: 'Toyota Camry 2022' })

    act(() => setViewportWidth(390))
    const heading = screen.getByRole('heading', { level: 1 })
    expect(heading).toHaveTextContent('Toyota Camry 2022')
    // Plate and owner are the line under the title, in the sub-header.
    expect(heading.closest('header')).toHaveTextContent('RUH 4821 · Ahmed Al-Rashid')
    expect(screen.getByText('6T1BF1FK5CX123456')).toBeInTheDocument()
    expect(screen.getByText('Service history')).toBeInTheDocument()
    expect(screen.getByText('Documents & expiry')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /New job card/ })).toBeInTheDocument()
    // The phone board draws no estimates panel and no breadcrumb.
    expect(screen.queryByText('EST-0231')).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).not.toBeInTheDocument()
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
