import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { SuppliersList } from '@/screens/parts/SuppliersList'

/** Suppliers, ported onto `Suppliers{,.Mobile}.dc.html`.
 *
 *  The repository is substituted rather than the hooks, so the real query
 *  keys and loading / error paths run. The directory honours `q` and
 *  `filter[status]` the way the server does, so the figures are proved to be
 *  the server's own totals rather than counts of the page. The two report
 *  accessors (`procurementInsights.summary`, `payablesApi.summary`) are fakes
 *  returning the server's shapes, which is what makes the live-only figures
 *  and the scorecard's performance columns reachable in a test. */

const h = vi.hoisted(() => ({
  state: {
    suppliers: [] as Record<string, unknown>[],
    partners: {} as Record<string, Record<string, unknown>>,
    fail: null as Error | null,
    /** Keep the directory read open, to see the loading state. */
    hold: false,
    queries: [] as Record<string, unknown>[],
    summaryCalls: 0,
    /** Make the procurement summary read fail. */
    summaryFail: false,
    /** Replace the summary's per-supplier rows (spend, then lead time). */
    summaryRows: null as { bySupplier: unknown[]; leadTime: unknown[] } | null,
  },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const { state } = h
  const refuse = () => Promise.reject(new actual.RepositoryError('forbidden', 'Read-only test double.'))

  const suppliers = {
    async list(query: { q?: string; pageSize?: number; filter?: Record<string, string> } = {}) {
      state.queries.push(query)
      if (state.fail) throw state.fail
      if (state.hold) return new Promise<never>(() => {})
      let rows = state.suppliers
      if (query.filter?.status) rows = rows.filter((row) => row.status === query.filter!.status)
      if (query.q) {
        const q = query.q.toLowerCase()
        rows = rows.filter((row) => String(row.name).toLowerCase().includes(q) || String(row.code).toLowerCase().includes(q))
      }
      const total = rows.length
      const size = query.pageSize ?? 25
      return { rows: rows.slice(0, size), page: { page: 1, pageSize: size, total, totalPages: 1 } }
    },
  }
  const partners = {
    async get(id: string) {
      const row = state.partners[id]
      if (!row) throw new actual.RepositoryError('not_found', 'No such partner.')
      return row
    },
  }
  const collection = (key: string) =>
    key === 'suppliers'
      ? { ...suppliers, get: refuse, create: refuse, update: refuse, delete: refuse }
      : key === 'partners'
        ? { ...partners, list: refuse, create: refuse, update: refuse, delete: refuse }
        : { list: refuse, get: refuse, create: refuse, update: refuse, delete: refuse }

  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, { get: (_target, key: string) => collection(key) }),
    procurementInsights: {
      async summary() {
        state.summaryCalls += 1
        if (state.summaryFail) throw new actual.RepositoryError('network', 'Network error')
        return {
          range: { from: '2026-01-01', to: null },
          timeZone: 'UTC',
          committed: { orders: 3, subtotalHalalas: 0, taxHalalas: 0, totalHalalas: 0 },
          draftsExcluded: { orders: 0, totalHalalas: 0 },
          bySupplier: state.summaryRows?.bySupplier ?? [
            { supplierId: 'S1', supplierName: 'Gulf Motor Supply', orders: 3, totalHalalas: 4_832_000 },
          ],
          byMonth: [],
          leadTime: {
            samples: 2,
            avgMinutes: 2160,
            receivedWithoutOrderDate: 0,
            bySupplier: state.summaryRows?.leadTime ?? [
              { supplierId: 'S1', supplierName: 'Gulf Motor Supply', samples: 2, avgMinutes: 2016, minMinutes: 1440, maxMinutes: 2592 },
            ],
          },
          networkIncluded: false,
          network: null,
          savingsTracked: false,
        }
      },
    },
    payablesApi: {
      async summary() {
        return {
          asOf: '2026-11-12',
          openCount: 3,
          outstandingHalalas: 2_461_575,
          overdueHalalas: 688_000,
          dueNext7DaysHalalas: 0,
          buckets: [
            { bucket: 'current', count: 2, balanceHalalas: 1_773_575 },
            { bucket: 'd1_30', count: 1, balanceHalalas: 688_000 },
            { bucket: 'd31_60', count: 0, balanceHalalas: 0 },
            { bucket: 'd61_90', count: 0, balanceHalalas: 0 },
            { bucket: 'd90_plus', count: 0, balanceHalalas: 0 },
          ],
          authority: { ceilingHalalas: null, canCreate: true, canEdit: true, canPost: true, canPay: true, canVoid: true },
        }
      },
    },
  }
})

const { SuppliersList } = await import('@/screens/parts/SuppliersList')
const { RepositoryError } = await import('@/data/repository')

const GULF = {
  _id: 'S1',
  _version: 1,
  id: 'SUP-0001',
  code: 'SUP-0001',
  name: 'Gulf Motor Supply',
  nameAr: 'الخليج لتوريد السيارات',
  contact: 'Fahad Al-Harbi',
  contactPhone: '+966 55 000 1122',
  contactEmail: null,
  status: 'active',
  partnerId: 'PT1',
}

const TABUK = {
  _id: 'S2',
  _version: 1,
  id: 'SUP-0002',
  code: 'SUP-0002',
  name: 'Tabuk Motors Wholesale',
  nameAr: null,
  contact: null,
  contactPhone: null,
  contactEmail: null,
  status: 'inactive',
  partnerId: null,
}

const PARTNER = {
  _id: 'PT1',
  kind: 'supplier',
  name: 'Gulf Motor Supply',
  vatNumber: '300000000000003',
  district: 'As Sulay',
  districtAr: null,
  city: 'Riyadh',
  cityAr: null,
  supplierPaymentTermId: null,
}

beforeEach(() => {
  setViewportWidth(1280)
  h.state.suppliers = [GULF, TABUK]
  h.state.partners = { PT1: PARTNER }
  h.state.fail = null
  h.state.hold = false
  h.state.queries = []
  h.state.summaryCalls = 0
  h.state.summaryFail = false
  h.state.summaryRows = null
})

describe('Suppliers — the board on desktop', () => {
  it('draws the breadcrumb and the title over the directory', async () => {
    renderWithProviders(<SuppliersList />, { role: 'procurement', route: '/suppliers' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Suppliers' })).toBeInTheDocument()
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(within(crumbs).getByRole('link', { name: 'Inventory' })).toHaveAttribute('href', '/inventory')
  })

  it('counts active and inactive from the server’s totals, not the page', async () => {
    h.state.suppliers = [GULF, TABUK, { ...TABUK, _id: 'S3', id: 'SUP-0003', code: 'SUP-0003', name: 'Qassim Spares' }]
    renderWithProviders(<SuppliersList />, { role: 'owner', route: '/suppliers' })
    const active = await screen.findByRole('group', { name: 'Active Suppliers' })
    // One active; two inactive (three in all, less the one).
    await waitFor(() => expect(within(active).getByText('1')).toBeInTheDocument())
    expect(within(active).getByText('2')).toBeInTheDocument()
    expect(within(active).getByText(/Inactive/)).toBeInTheDocument()
    expect(h.state.queries).toContainEqual({ pageSize: 1, filter: { status: 'active' } })
    expect(h.state.queries).toContainEqual({ pageSize: 1 })
  })

  it('shows payables, overdue bills and lead time from the two server summaries', async () => {
    renderWithProviders(<SuppliersList />, { role: 'owner', route: '/suppliers' })
    const payables = await screen.findByRole('group', { name: 'Payables' })
    await waitFor(() => expect(within(payables).getByText('24,615.75')).toBeInTheDocument())
    expect(within(payables).getByText(/open bills/)).toBeInTheDocument()
    const overdue = screen.getByRole('group', { name: 'Overdue bills' })
    await waitFor(() => expect(within(overdue).getByText('6,880.00')).toBeInTheDocument())
    expect(within(overdue).getByText(/bills past due/)).toBeInTheDocument()
    const lead = screen.getByRole('group', { name: 'Avg Lead Time' })
    // 2,160 minutes is a day and a half.
    await waitFor(() => expect(within(lead).getByText('1.5 days')).toBeInTheDocument())
  })

  it('lists the directory as a scorecard and selects the first supplier', async () => {
    renderWithProviders(<SuppliersList />, { role: 'owner', route: '/suppliers' })
    const gulf = await screen.findByRole('button', { name: /Gulf Motor Supply/ })
    expect(gulf).toHaveAttribute('aria-pressed', 'true')
    // This year's committed orders and spend, from the report, on the row.
    await waitFor(() => expect(within(gulf).getByText('48,320.00')).toBeInTheDocument())
    expect(within(gulf).getByText('3')).toBeInTheDocument()
    expect(within(gulf).getByText('1.4 days')).toBeInTheDocument()
    const tabuk = screen.getByRole('button', { name: /Tabuk Motors Wholesale/ })
    expect(tabuk).toHaveAttribute('aria-pressed', 'false')
    // A supplier with nothing on the report shows a dash, never a zero spend.
    expect(within(tabuk).getAllByText('—').length).toBe(3)
  })

  it('a renamed supplier’s report rows are summed onto one supplier, lead time weighted by samples', async () => {
    // The server groups on (supplier_id, supplier_name): a rename mid-year
    // sends two rows with one id.
    h.state.summaryRows = {
      bySupplier: [
        { supplierId: 'S1', supplierName: 'Gulf Motor Supply', orders: 3, totalHalalas: 4_832_000 },
        { supplierId: 'S1', supplierName: 'Gulf Motor Supply Co.', orders: 2, totalHalalas: 1_000_000 },
      ],
      leadTime: [
        { supplierId: 'S1', supplierName: 'Gulf Motor Supply', samples: 3, avgMinutes: 1440, minMinutes: 1440, maxMinutes: 1440 },
        { supplierId: 'S1', supplierName: 'Gulf Motor Supply Co.', samples: 1, avgMinutes: 4320, minMinutes: 4320, maxMinutes: 4320 },
      ],
    }
    renderWithProviders(<SuppliersList />, { role: 'owner', route: '/suppliers' })
    const gulf = await screen.findByRole('button', { name: /Gulf Motor Supply/ })
    await waitFor(() => expect(within(gulf).getByText('58,320.00')).toBeInTheDocument())
    expect(within(gulf).getByText('5')).toBeInTheDocument()
    // (3 × 1,440 + 1 × 4,320) / 4 = 2,160 minutes = 1.5 days.
    expect(within(gulf).getByText('1.5 days')).toBeInTheDocument()
    const detail = screen.getByRole('region', { name: /Gulf Motor Supply/ })
    expect(within(detail).getByText('Received this year').parentElement).toHaveTextContent('4')
  })

  it('a failed performance report shows the tiles as unavailable, never as zero', async () => {
    h.state.summaryFail = true
    renderWithProviders(<SuppliersList />, { role: 'owner', route: '/suppliers' })
    const detail = await screen.findByRole('region', { name: /Gulf Motor Supply/ })
    await waitFor(() => expect(within(detail).getByText('Supplier performance could not be loaded')).toBeInTheDocument())
    for (const label of ['Orders this year', 'Purchases this year', 'Received this year']) {
      const tile = within(detail).getByText(label).parentElement!
      expect(tile).toHaveTextContent('—')
      expect(tile).not.toHaveTextContent(/\d/)
    }
  })

  it('opens the selected supplier with its partner’s VAT number and address', async () => {
    renderWithProviders(<SuppliersList />, { role: 'owner', route: '/suppliers' })
    const detail = await screen.findByRole('region', { name: /Gulf Motor Supply/ })
    await waitFor(() => expect(within(detail).getByText('300000000000003')).toBeInTheDocument())
    expect(within(detail).getByText('As Sulay، Riyadh')).toBeInTheDocument()
    expect(within(detail).getByText(/Fahad Al-Harbi/)).toBeInTheDocument()
    expect(within(detail).getByText('+966 55 000 1122')).toBeInTheDocument()
    // New PO carries the supplier to the order screen.
    expect(within(detail).getByRole('link', { name: 'New PO' })).toHaveAttribute('href', '/purchase-order?supplier=S1')
  })

  it('selecting another supplier moves the panel to it', async () => {
    const user = userEvent.setup()
    renderWithProviders(<SuppliersList />, { role: 'owner', route: '/suppliers' })
    await user.click(await screen.findByRole('button', { name: /Tabuk Motors Wholesale/ }))
    const detail = await screen.findByRole('region', { name: /Tabuk Motors Wholesale/ })
    // «New PO» follows the selection: the server raises an order against any
    // supplier in the directory, inactive included.
    expect(within(detail).getByRole('link', { name: 'New PO' })).toHaveAttribute('href', '/purchase-order?supplier=S2')
    expect(screen.getByRole('button', { name: /Tabuk Motors Wholesale/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('searches on the server and says when nothing matched', async () => {
    const user = userEvent.setup()
    renderWithProviders(<SuppliersList />, { role: 'owner', route: '/suppliers' })
    await screen.findByRole('button', { name: /Gulf Motor Supply/ })
    await user.type(screen.getByRole('searchbox'), 'zzz')
    expect(await screen.findByText('No suppliers found')).toBeInTheDocument()
    expect(h.state.queries.some((q) => q.q === 'zzz')).toBe(true)
  })

  it('an empty directory says so', async () => {
    h.state.suppliers = []
    renderWithProviders(<SuppliersList />, { role: 'owner', route: '/suppliers' })
    expect(await screen.findByText('No suppliers added yet')).toBeInTheDocument()
    expect(screen.queryByRole('button', { pressed: true })).toBeNull()
  })

  it('while the directory loads it says so, and draws no scorecard or empty state', async () => {
    h.state.hold = true
    renderWithProviders(<SuppliersList />, { role: 'owner', route: '/suppliers' })
    expect(await screen.findByText('Loading suppliers...')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Scorecard' })).toBeNull()
    expect(screen.queryByText('No suppliers added yet')).toBeNull()
  })

  it('a failed read offers a retry', async () => {
    h.state.fail = new RepositoryError('network', 'Network error')
    renderWithProviders(<SuppliersList />, { role: 'owner', route: '/suppliers' })
    expect(await screen.findByRole('button', { name: /Retry|Try again/ })).toBeInTheDocument()
  })

  it('a supplier session reads no cross-supplier report and sees no payables', async () => {
    renderWithProviders(<SuppliersList />, { role: 'supplier', route: '/suppliers' })
    await screen.findByRole('button', { name: /Gulf Motor Supply/ })
    expect(h.state.summaryCalls).toBe(0)
    expect(screen.queryByRole('group', { name: 'Payables' })).toBeNull()
    expect(screen.queryByRole('group', { name: 'Avg Lead Time' })).toBeNull()
  })
})

describe('Suppliers — the phone board', () => {
  it('heads the page with the active count and drops the performance columns from the rows', async () => {
    setViewportWidth(390)
    renderWithProviders(<SuppliersList />, { role: 'owner', route: '/suppliers' })
    const header = (await screen.findByRole('heading', { level: 1, name: /Suppliers/ })).closest('header')!
    await waitFor(() => expect(within(header).getByText('1')).toBeInTheDocument())
    const gulf = await screen.findByRole('button', { name: /Gulf Motor Supply/ })
    expect(within(gulf).queryByText('48,320.00')).toBeNull()
    // The selected supplier's panel follows the list in the one scroller.
    expect(await screen.findByRole('region', { name: /Gulf Motor Supply/ })).toBeInTheDocument()
  })
})
