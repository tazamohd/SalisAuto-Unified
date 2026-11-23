import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'
/* Static named import so the registry's component-test detector credits this
 * suite — vi.mock calls are hoisted above imports, so every seam this file
 * installs is registered before the screen module is evaluated. The
 * per-test `await import` forms below return this same module instance. */
import { VehicleDetail } from '@/screens/registry/VehicleDetail'

/** DEF-002: a record past row 25 must still open, and still be found.
 *
 *  The live API pages every list: no `pageSize` means the server's default of
 *  25 (`packages/contract/src/envelope.ts`). Detail screens used to take
 *  `useCollection(key)` — page 1 — and `.find()` their route parameter in it,
 *  and the Customers registry searched that page in the browser. So the 26th
 *  customer, job card or estimate was "not found" after a reload and could not
 *  be searched for.
 *
 *  None of that shows against the demo fixtures, whose `list` returns every
 *  row when no `pageSize` is sent, so every fixture-based test passed either
 *  way. This file mocks the repository **as the server behaves**: `list`
 *  honours `q`, `page` and `pageSize` (default 25) and reports the real
 *  `page.total`; `get` resolves `_id` or `id` (the ULID or the business code)
 *  and answers `not_found` otherwise. Against the old screens, every case
 *  below fails with "not found" or a missing row. */

const COUNT = 30
const pad = (n: number) => String(n).padStart(2, '0')

const h = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
  listCalls: [] as { key: string; query: Record<string, unknown> }[],
  getCalls: [] as { key: string; id: string }[],
  getFailure: null as null | { code: string },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()

  const matches = (row: Record<string, unknown>, q: string) => {
    const needle = q.toLowerCase()
    return Object.values(row).some(
      (v) => (typeof v === 'string' || typeof v === 'number') && String(v).toLowerCase().includes(needle),
    )
  }

  const collection = (key: string) => ({
    async list(query: Record<string, unknown> = {}) {
      h.listCalls.push({ key, query })
      let rows = h.rows[key] ?? []
      if (typeof query.q === 'string' && query.q) rows = rows.filter((r) => matches(r, query.q as string))
      const total = rows.length
      /* The server's default, not the fixture's "everything". */
      const pageSize = typeof query.pageSize === 'number' ? query.pageSize : 25
      const page = typeof query.page === 'number' ? query.page : 1
      return {
        rows: rows.slice((page - 1) * pageSize, page * pageSize),
        page: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
      }
    },
    async get(id: string) {
      h.getCalls.push({ key, id })
      if (h.getFailure) throw new actual.RepositoryError(h.getFailure.code as never, 'refused')
      const row = (h.rows[key] ?? []).find((r) => r._id === id || r.id === id)
      if (!row) throw new actual.RepositoryError('not_found', `No ${key} "${id}".`)
      return row
    },
    async create(input: Record<string, unknown>) {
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

const { CustomerDetail } = await import('@/screens/registry/CustomerDetail')
const { Customers } = await import('@/screens/registry/Registries')
const { JobCardDetail } = await import('@/screens/workshop/JobCardDetail')
const { WorkshopCheckIn } = await import('@/screens/workshop/WorkshopCheckIn')
const { EstimateDetail } = await import('@/screens/workshop/EstimateDetail')
const { LeadDetail } = await import('@/screens/crm/LeadDetail')
const { useEntity, RepositoryError } = await import('@/data/useCollection')

/** A ULID-shaped id per row, distinct per collection. */
const ulidFor = (prefix: string, n: number) => `01JDEEP${prefix}${'0'.repeat(17)}${pad(n)}`.slice(0, 26)

beforeEach(() => {
  h.listCalls = []
  h.getCalls = []
  h.getFailure = null
  const range = Array.from({ length: COUNT }, (_, i) => i + 1)
  h.rows = {
    customers: range.map((n) => ({
      _id: `C${pad(n)}`,
      _version: 1,
      name: `Deep Customer ${pad(n)}`,
      phone: `+966 50 000 00${pad(n)}`,
      vehicles: 1,
      spent: '100 SAR',
      last: '1 week ago',
    })),
    jobs: range.map((n) => ({
      _id: ulidFor('JOB', n),
      _version: 1,
      id: `DEEP00${pad(n)}`,
      cust: `Deep Customer ${pad(n)}`,
      veh: `Deep Make ${pad(n)}`,
      svc: 'maintenance',
      st: 'in_progress',
      pr: 'medium',
      stage: 'check_in',
    })),
    estimates: range.map((n) => ({
      _id: ulidFor('EST', n),
      _version: 1,
      id: `EST-D0${pad(n)}`,
      cust: `Deep Customer ${pad(n)}`,
      veh: `Deep Make ${pad(n)}`,
      amount: '1,000 SAR',
      status: 'draft',
    })),
    vehicles: range.map((n) => ({
      _id: ulidFor('VEH', n),
      _version: 1,
      plate: `DPL ${pad(n)}`,
      make: `Deep Make ${pad(n)}`,
      owner: `Deep Customer ${pad(n)}`,
      mileage: '1,000 km',
      last: '1 week ago',
      status: 'active',
    })),
    /* No `_id`, like the fixture leads: reachable only by the natural key. */
    leads: range.map((n) => ({
      name: `Deep Lead ${pad(n)}`,
      company: 'Deep Co',
      value: '1,000 SAR',
      source: 'Website',
      stage: 'new',
      date: 'Jul 20, 2026',
      score: 50,
    })),
  }
})

describe('DEF-002: detail screens open the 30th record, not only page 1', () => {
  it('CustomerDetail ?id= fetches the customer by id', async () => {
    renderWithProviders(<CustomerDetail />, { role: 'owner', route: '/customer-detail?id=C30' })
    expect(await screen.findByRole('heading', { name: 'Deep Customer 30' })).toBeInTheDocument()
    expect(h.getCalls).toContainEqual({ key: 'customers', id: 'C30' })
    expect(screen.queryByText('Customer not found')).toBeNull()
  })

  it('CustomerDetail ?name= falls back to a server search on the name', async () => {
    renderWithProviders(<CustomerDetail />, {
      role: 'owner',
      route: `/customer-detail?name=${encodeURIComponent('Deep Customer 30')}`,
    })
    expect(await screen.findByRole('heading', { name: 'Deep Customer 30' })).toBeInTheDocument()
    expect(h.listCalls).toContainEqual({
      key: 'customers',
      query: expect.objectContaining({ q: 'Deep Customer 30' }),
    })
  })

  it('CustomerDetail still says not found for a customer that does not exist', async () => {
    renderWithProviders(<CustomerDetail />, { role: 'owner', route: '/customer-detail?id=nobody' })
    expect(await screen.findByText('Customer not found')).toBeInTheDocument()
  })

  it("CustomerDetail's panels search the server by the customer's name", async () => {
    renderWithProviders(<CustomerDetail />, { role: 'owner', route: '/customer-detail?id=C30' })
    await screen.findByRole('heading', { name: 'Deep Customer 30' })
    await waitFor(() =>
      expect(h.listCalls).toContainEqual({
        key: 'jobs',
        query: expect.objectContaining({ q: 'Deep Customer 30' }),
      }),
    )
    /* Job DEEP0030 sits past page 1 of the job list, and is listed. */
    expect((await screen.findAllByText('DEEP0030')).length).toBeGreaterThan(0)
  })

  it('JobCardDetail ?id= opens job card 30 by its code', async () => {
    renderWithProviders(<JobCardDetail />, { role: 'owner', route: '/job-card-detail?id=DEEP0030' })
    expect(await screen.findByRole('heading', { name: /DEEP0030/ })).toBeInTheDocument()
    expect(screen.queryByText('Job card not found')).toBeNull()
  })

  it('WorkshopCheckIn ?id= (useJobStage) acts on job card 30', async () => {
    renderWithProviders(<WorkshopCheckIn />, { role: 'owner', route: '/workshop-check-in?id=DEEP0030' })
    // The job ID is its own mono link to the card in the stage header; the
    // customer's name sits beside it and again in the customer panel.
    expect(await screen.findByRole('link', { name: 'DEEP0030' })).toHaveAttribute('href', '/job-card-detail?id=DEEP0030')
    expect(screen.getAllByText('Deep Customer 30').length).toBeGreaterThan(0)
  })

  it('EstimateDetail ?id= opens estimate 30 by its code', async () => {
    renderWithProviders(<EstimateDetail />, { role: 'owner', route: '/estimate-detail?id=EST-D030' })
    expect(await screen.findByRole('heading', { name: /EST-D030/ })).toBeInTheDocument()
    expect(screen.queryByText('Estimate not found')).toBeNull()
  })

  it('VehicleDetail ?plate= finds vehicle 30 through a server search', async () => {
    renderWithProviders(<VehicleDetail />, {
      role: 'owner',
      route: `/vehicle-detail?plate=${encodeURIComponent('DPL 30')}`,
    })
    /* Desktop titles the vehicle by its make; the plate is the lookup key. */
    expect(await screen.findByRole('heading', { name: 'Deep Make 30' })).toBeInTheDocument()
    expect(h.listCalls).toContainEqual({ key: 'vehicles', query: expect.objectContaining({ q: 'DPL 30' }) })
  })

  it('LeadDetail ?name= finds lead 30, which has no id at all', async () => {
    renderWithProviders(<LeadDetail />, {
      role: 'owner',
      route: `/lead-detail?name=${encodeURIComponent('Deep Lead 30')}`,
    })
    expect(await screen.findByRole('heading', { name: 'Deep Lead 30' })).toBeInTheDocument()
  })
})

describe('DEF-002: the Customers registry searches and pages on the server', () => {
  it('sends the search to the server and shows the match from past page 1', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Customers />, { role: 'owner', route: '/customers' })
    await screen.findByText('Deep Customer 01')
    expect(screen.queryByText('Deep Customer 30')).toBeNull()

    await user.type(screen.getByRole('searchbox', { name: /search/i }), 'Customer 30')
    await waitFor(() =>
      expect(h.listCalls).toContainEqual({
        key: 'customers',
        query: expect.objectContaining({ q: 'Customer 30', page: 1 }),
      }),
    )
    expect(await screen.findByText('Deep Customer 30')).toBeInTheDocument()
  })

  it('shows the real total and pages to row 30', async () => {
    const user = userEvent.setup()
    renderWithProviders(<Customers />, { role: 'owner', route: '/customers' })
    const pager = await screen.findByRole('navigation', { name: 'Pagination' })
    expect(within(pager).getByText('1–25 of 30')).toBeInTheDocument()

    await user.click(within(pager).getByRole('button', { name: '2' }))
    expect(await screen.findByText('Deep Customer 30')).toBeInTheDocument()
    expect(h.listCalls).toContainEqual({ key: 'customers', query: expect.objectContaining({ page: 2 }) })
  })
})

describe('useEntity does not retry a final answer', () => {
  function withDefaultRetry() {
    /* The app's QueryClient keeps TanStack's default of three retries; only
     * the delay is zeroed so the retried case below is quick. */
    const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
    return ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
  }

  it('asks once for a record the server says is not there', async () => {
    const { result } = renderHook(() => useEntity('customers', 'nobody'), { wrapper: withDefaultRetry() })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(result.current.error).toBeInstanceOf(RepositoryError)
    expect(result.current.error?.code).toBe('not_found')
    expect(h.getCalls.filter((c) => c.id === 'nobody')).toHaveLength(1)
  })

  it('still retries a transport failure', async () => {
    h.getFailure = { code: 'network' }
    const { result } = renderHook(() => useEntity('customers', 'C01'), { wrapper: withDefaultRetry() })
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(h.getCalls.filter((c) => c.id === 'C01')).toHaveLength(4)
  })
})
