import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { InvoiceCreate } from '@/screens/finance/InvoiceCreate'
import { Technicians } from '@/screens/registry/Registries'

/** DEF-008: the Vehicles, Estimates, Technicians and Fleets registries, the
 *  vehicle-owner picker and the invoice-customer picker all reach records
 *  that are not on the first page of their list.
 *
 *  The live API pages every list: no `pageSize` means 25 rows, and no request
 *  may ask for more than 200 (`packages/contract/src/envelope.ts`). The
 *  registries used to search page 1 in the browser, and both pickers offered
 *  the newest 200 customers — so in a larger shop the 30th vehicle could not be
 *  searched for, and an older customer could not be chosen as an owner or
 *  linked to an invoice.
 *
 *  The demo fixtures hide all of that (their `list` returns every row when no
 *  `pageSize` is sent), so this file mocks the repository **as the server
 *  behaves**: `list` honours `q`, `filter`, `sort` (`createdAt` ascending by
 *  default), `page` and `pageSize` (default 25, above 200 refused) and reports
 *  the real `page.total`. Each registry holds 30 rows; the customer register
 *  holds 250, and the one the pickers look for is the 7th oldest — outside the
 *  newest 200. */

const REGISTRY_ROWS = 30
const CUSTOMER_ROWS = 250
/** The customer the pickers must find: older than the newest 200. */
const OLD = 7
const pad = (n: number, width = 2) => String(n).padStart(width, '0')

const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
  listCalls: [] as { key: string; query: Record<string, unknown> }[],
  created: [] as { key: string; input: Record<string, unknown> }[],
  createInvoice: vi.fn(),
}))

vi.mock('@/screens/finance/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/screens/finance/api')>()
  return { ...actual, createInvoice: h.createInvoice }
})

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()

  const matches = (row: Record<string, unknown>, q: string) => {
    const needle = q.toLowerCase()
    return Object.entries(row).some(
      ([k, v]) =>
        !k.startsWith('_') &&
        (typeof v === 'string' || typeof v === 'number') &&
        String(v).toLowerCase().includes(needle),
    )
  }

  const collection = (key: string) => ({
    async list(query: Record<string, unknown> = {}) {
      h.listCalls.push({ key, query })
      const pageSize = typeof query.pageSize === 'number' ? query.pageSize : 25
      if (pageSize > 200) throw new actual.RepositoryError('bad_request', 'pageSize above 200')
      let rows = (h.rows[key] ?? []).slice()
      if (typeof query.q === 'string' && query.q) rows = rows.filter((r) => matches(r, query.q as string))
      for (const [field, value] of Object.entries((query.filter ?? {}) as Record<string, unknown>)) {
        rows = rows.filter((r) => r[field] === value)
      }
      if (query.sort === 'createdAt:desc') rows.reverse()
      const total = rows.length
      const page = typeof query.page === 'number' ? query.page : 1
      return {
        rows: rows.slice((page - 1) * pageSize, page * pageSize),
        page: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
      }
    },
    async get(id: string) {
      const row = (h.rows[key] ?? []).find((r) => r._id === id || r.id === id)
      if (!row) throw new actual.RepositoryError('not_found', `No ${key} "${id}".`)
      return row
    },
    async create(input: Record<string, unknown>) {
      h.created.push({ key, input })
      return { ...input, _id: 'NEW', _version: 1 }
    },
    async update(_id: string, patch: Record<string, unknown>) {
      return patch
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
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
  }
})

const { Vehicles, Estimates, Technicians, FleetManagement } = await import('@/screens/registry/Registries')
const { VehicleFormModal } = await import('@/screens/registry/VehicleForm')
const { InvoiceCreate } = await import('@/screens/finance/InvoiceCreate')

const OLD_CUSTOMER_ID = `01JHESSA${'0'.repeat(15)}${pad(OLD, 3)}`
const OLD_CUSTOMER_NAME = 'Hessa Al-Qahtani'

beforeEach(() => {
  h.listCalls = []
  h.created = []
  h.createInvoice.mockReset()
  const range = (count: number) => Array.from({ length: count }, (_, i) => i + 1)
  const meta = (n: number) => ({ _version: 1, _createdAt: new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString() })
  h.rows = {
    vehicles: range(REGISTRY_ROWS).map((n) => ({
      ...meta(n),
      _id: `V${pad(n)}`,
      plate: `DPL ${pad(n)}`,
      make: `Deepmake Model ${pad(n)}`,
      owner: `Deepowner ${pad(n)}`,
      mileage: '1,000 km',
      last: '',
      /* Only row 30 is in the workshop, so the status filter has one match
       * and it is off page 1. */
      status: n === REGISTRY_ROWS ? 'service' : 'active',
    })),
    estimates: range(REGISTRY_ROWS).map((n) => ({
      ...meta(n),
      _id: `E${pad(n)}`,
      id: `EST-DQ${pad(n)}`,
      cust: `Deepcust ${pad(n)}`,
      veh: `Deepveh ${pad(n)}`,
      amount: '100 SAR',
      status: 'draft',
    })),
    technicians: range(REGISTRY_ROWS).map((n) => ({
      ...meta(n),
      _id: `T${pad(n)}`,
      name: `Deeptech ${pad(n)}`,
      specialty: `Deepspec ${pad(n)}`,
      jobs: 0,
      rating: '4.5',
    })),
    fleets: range(REGISTRY_ROWS).map((n) => ({
      ...meta(n),
      _id: `F${pad(n)}`,
      name: `Deepfleet ${pad(n)}`,
      vehicles: 3,
      active: 1,
      contract: 'active',
    })),
    customers: range(CUSTOMER_ROWS).map((n) =>
      n === OLD
        ? { ...meta(n), _id: OLD_CUSTOMER_ID, name: OLD_CUSTOMER_NAME, phone: '+966 55 000 0007' }
        : { ...meta(n), _id: `01JCAST${'0'.repeat(16)}${pad(n, 3)}`, name: `Walkin Customer ${pad(n, 3)}`, phone: `+966 50 000 0${pad(n, 3)}` },
    ),
  }
})

/** One registry, the text row 1 and row 30 show, and a search that the server
 *  answers with row 30 alone. */
const REGISTRIES = [
  { name: 'Vehicles', Screen: Vehicles, key: 'vehicles', first: 'DPL 01', last: 'DPL 30', search: 'deepowner 30' },
  { name: 'Estimates', Screen: Estimates, key: 'estimates', first: 'EST-DQ01', last: 'EST-DQ30', search: 'Deepcust 30' },
  { name: 'Technicians', Screen: Technicians, key: 'technicians', first: 'Deeptech 01', last: 'Deeptech 30', search: 'deepspec 30' },
  { name: 'Fleets', Screen: FleetManagement, key: 'fleets', first: 'Deepfleet 01', last: 'Deepfleet 30', search: 'Deepfleet 30' },
] as const

describe.each(REGISTRIES)('DEF-008: the $name registry searches and pages on the server', (c) => {
  it('sends the search to the server as q and shows the match from past page 1', async () => {
    const user = userEvent.setup()
    renderWithProviders(<c.Screen />, { role: 'owner', route: '/' })
    await screen.findByText(c.first)
    expect(screen.queryByText(c.last)).toBeNull()

    await user.type(screen.getByRole('searchbox', { name: /search/i }), c.search)
    await waitFor(() =>
      expect(h.listCalls).toContainEqual({
        key: c.key,
        query: expect.objectContaining({ q: c.search, page: 1, pageSize: 25 }),
      }),
    )
    expect(await screen.findByText(c.last)).toBeInTheDocument()
    expect(screen.queryByText(c.first)).toBeNull()
  })

  it('shows the real total and pages to row 30', async () => {
    const user = userEvent.setup()
    renderWithProviders(<c.Screen />, { role: 'owner', route: '/' })
    const pager = await screen.findByRole('navigation', { name: 'Pagination' })
    expect(within(pager).getByText('1–25 of 30')).toBeInTheDocument()

    await user.click(within(pager).getByRole('button', { name: '2' }))
    expect(await screen.findByText(c.last)).toBeInTheDocument()
    expect(h.listCalls).toContainEqual({ key: c.key, query: expect.objectContaining({ page: 2, pageSize: 25 }) })
  })
})

describe('DEF-008: the Vehicles status filter narrows every row, not the page', () => {
  it('sends filter[status] and lists the one match, which is past page 1', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Vehicles />, { role: 'owner', route: '/vehicles' })
    await screen.findByText('DPL 01')
    expect(screen.queryByText('DPL 30')).toBeNull()

    /* The status filter is the board's chip row (a radio group), one chip per
     * vehicle status; «In Service» is `service`. */
    await user.click(screen.getByRole('radio', { name: /In Service/ }))
    await waitFor(() =>
      expect(h.listCalls).toContainEqual({
        key: 'vehicles',
        query: expect.objectContaining({ filter: { status: 'service' }, page: 1 }),
      }),
    )
    expect(await screen.findByText('DPL 30')).toBeInTheDocument()
    expect(screen.queryByText('DPL 01')).toBeNull()
  })
})

describe('DEF-008: the vehicle-owner picker searches every customer on the server', () => {
  it('finds a customer older than the newest 200 and saves them as the owner', async () => {
    const user = userEvent.setup()
    renderWithProviders(<VehicleFormModal open onClose={() => {}} />, { role: 'owner', route: '/vehicles' })
    const dialog = await screen.findByRole('dialog')

    await user.click(within(dialog).getByRole('button', { name: /No owner on record/ }))
    await user.type(within(dialog).getByRole('textbox', { name: 'Search...' }), 'Hessa')
    await waitFor(() =>
      expect(h.listCalls).toContainEqual({ key: 'customers', query: expect.objectContaining({ q: 'Hessa' }) }),
    )
    /* The visual list, not the native <select> kept behind it for screen readers. */
    const list = within(dialog).getByRole('listbox')
    await user.click(await within(list).findByRole('option', { name: new RegExp(OLD_CUSTOMER_NAME) }))

    await user.type(within(dialog).getByLabelText(/Plate/), 'RUH 1234')
    await user.type(within(dialog).getByLabelText(/Make & Model/), 'Toyota Camry 2022')
    await user.click(within(dialog).getByRole('button', { name: 'Add Vehicle' }))

    await waitFor(() => expect(h.created).toHaveLength(1))
    expect(h.created[0]).toEqual({
      key: 'vehicles',
      input: expect.objectContaining({ customerId: OLD_CUSTOMER_ID, ownerName: OLD_CUSTOMER_NAME }),
    })
    /* Every customer read stayed within what the API accepts. */
    for (const call of h.listCalls.filter((c) => c.key === 'customers')) {
      expect(Number(call.query.pageSize ?? 25)).toBeLessThanOrEqual(200)
    }
  })
})

describe('DEF-008: the invoice-customer picker searches every customer on the server', () => {
  it('suggests a customer older than the newest 200 and bills their record, not just their name', async () => {
    h.createInvoice.mockResolvedValue({
      _id: 'ULID',
      id: 'INV-2026-0999',
      subtotalHalalas: 31_000,
      taxHalalas: 4_650,
      discountHalalas: 0,
      totalHalalas: 35_650,
    })
    const user = userEvent.setup()
    renderWithProviders(<InvoiceCreate />, { role: 'accountant', route: '/invoice-create' })

    const field = screen.getByRole('combobox', { name: /Customer/ })
    await user.type(field, 'Hessa')
    await waitFor(() =>
      expect(h.listCalls).toContainEqual({ key: 'customers', query: expect.objectContaining({ q: 'Hessa' }) }),
    )
    await user.click(await screen.findByRole('option', { name: new RegExp(OLD_CUSTOMER_NAME) }))
    expect(field).toHaveValue(OLD_CUSTOMER_NAME)

    /* P0-3 (C1): the draft starts empty — a line is typed, as at the desk. */
    await user.type(screen.getByLabelText('Description'), 'Front brake pads')
    await user.type(screen.getByLabelText('Unit Price'), '310')
    await user.click(screen.getByRole('button', { name: /Save Draft/ }))
    await waitFor(() => expect(h.createInvoice).toHaveBeenCalledTimes(1))
    expect(h.createInvoice.mock.calls[0][0]).toEqual(
      expect.objectContaining({ customerName: OLD_CUSTOMER_NAME, customerId: OLD_CUSTOMER_ID }),
    )
  })

  it('still bills a walk-in by name when no customer record matches', async () => {
    h.createInvoice.mockResolvedValue({ id: 'INV-2026-1000', subtotalHalalas: 0, taxHalalas: 0, totalHalalas: 0 })
    const user = userEvent.setup()
    renderWithProviders(<InvoiceCreate />, { role: 'accountant', route: '/invoice-create' })

    await user.type(screen.getByRole('combobox', { name: /Customer/ }), 'Nobody On Record')
    /* P0-3 (C1): a line is typed before the save, as at the desk. */
    await user.type(screen.getByLabelText('Description'), 'Odd job')
    await user.type(screen.getByLabelText('Unit Price'), '90')
    await user.click(screen.getByRole('button', { name: /Save Draft/ }))
    await waitFor(() => expect(h.createInvoice).toHaveBeenCalledTimes(1))
    const input = h.createInvoice.mock.calls[0][0]
    expect(input.customerName).toBe('Nobody On Record')
    expect(input).not.toHaveProperty('customerId')
  })
})
