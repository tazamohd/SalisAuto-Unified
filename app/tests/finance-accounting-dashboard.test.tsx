import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { arabic, renderWithProviders } from './helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { AccountingDashboard } from '@/screens/accounting/AccountingDashboard'

/** The finance-flow Accounting menu (`AccountingMenu`) and the accounting
 *  dashboard (Dashboard.dc.html) it heads.
 *
 *  The menu is shared by every finance-flow screen, so its targets, its
 *  active marker and its RBAC filter are the contract under test. The
 *  dashboard's invariant is that every figure is the server's: the money
 *  comes from the summaries, the counts from the collections' page totals,
 *  and a journal with no live API says so instead of printing zeros. */

const api = vi.hoisted(() => ({
  invoicesSummary: vi.fn(),
  payablesSummary: vi.fn(),
  dailyClose: vi.fn(),
  totals: {} as Record<string, number>,
}))

vi.mock('@/data/repository', async () => {
  const actual = await vi.importActual<typeof import('@/data/repository')>('@/data/repository')
  return {
    ...actual,
    isLive: true,
    financeReports: { ...actual.financeReports, invoicesSummary: api.invoicesSummary },
    payablesApi: { summary: api.payablesSummary },
  }
})

vi.mock('@/data/repository/apis-daily-close', () => ({
  dailyCloseApi: { get: api.dailyClose, save: vi.fn() },
  dailyCloseKey: (date: string) => ['daily-close', date],
}))

vi.mock('@/data/useCollection', async () => {
  const actual = await vi.importActual<typeof import('@/data/useCollection')>('@/data/useCollection')
  return {
    ...actual,
    usePagedCollection: (key: string, query?: { filter?: Record<string, unknown> }) => {
      const filter = query?.filter ? Object.entries(query.filter).map(([k, v]) => `${k}=${String(v)}`).join('&') : ''
      const total = api.totals[filter ? `${key}?${filter}` : key] ?? 0
      return {
        data: { rows: [], page: { page: 1, pageSize: 1, total, totalPages: total } },
        isLoading: false,
        error: null,
        refetch: () => undefined,
      }
    },
  }
})

const { AccountingMenu } = await import('@/screens/accounting/AccountingMenu')
const { AccountingDashboard, MONTH_CLOSE_STAGES } = await import('@/screens/accounting/AccountingDashboard')

beforeEach(() => {
  window.localStorage.clear()
  api.invoicesSummary.mockReset().mockResolvedValue({
    range: { from: null, to: null },
    count: 12,
    invoicedHalalas: 9_000_000,
    subtotalHalalas: 7_826_087,
    vatHalalas: 1_173_913,
    discountHalalas: 0,
    paidHalalas: 4_769_950,
    outstandingHalalas: 14_730_050,
    byStatus: [
      /* A draft carries a balance but is not owed yet: it must not count. */
      { status: 'draft', count: 2, invoicedHalalas: 0, outstandingHalalas: 500_000 },
      { status: 'unpaid', count: 5, invoicedHalalas: 0, outstandingHalalas: 10_000_000 },
      { status: 'partial', count: 3, invoicedHalalas: 0, outstandingHalalas: 4_230_050 },
      { status: 'paid', count: 4, invoicedHalalas: 0, outstandingHalalas: 0 },
    ],
  })
  api.payablesSummary.mockReset().mockResolvedValue({
    asOf: '2026-11-12',
    openCount: 12,
    outstandingHalalas: 9_624_000,
    overdueHalalas: 1_397_250,
    dueNext7DaysHalalas: 1_840_000,
    buckets: [],
    authority: { ceilingHalalas: null, canCreate: true, canEdit: true, canPost: true, canPay: true, canVoid: true },
  })
  api.dailyClose.mockReset().mockResolvedValue({
    businessDate: '2026-11-12',
    branchId: 'BR01',
    expected: {
      cashHalalas: 274_550,
      cardHalalas: 624_000,
      transferHalalas: 0,
      otherHalalas: 0, storeCreditHalalas: 0,
      invoiceCount: 4,
      paymentCount: 6,
    },
    close: null,
  })
  api.totals = {
    bankStatements: 40,
    'bankStatements?matched=false': 3,
    'journalEntries?status=draft': 4,
  }
})

describe('AccountingMenu', () => {
  it('links each section to the screen that owns it and marks the active one', () => {
    renderWithProviders(<AccountingMenu active="vendors" />, { role: 'accountant' })
    const nav = screen.getByRole('navigation', { name: 'Accounting menu' })
    const links = within(nav).getAllByRole('link')
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Dashboard', '/accounting'],
      ['Customers', '/invoices'],
      ['Vendors', '/accounts-payable'],
      ['Accounting', '/bank-reconciliation'],
      ['Reports', '/partners-current-account'],
      ['Configuration', '/chart-of-accounts'],
    ])
    expect(within(nav).getByRole('link', { name: 'Vendors' })).toHaveAttribute('aria-current', 'page')
    expect(links.filter((link) => link.hasAttribute('aria-current'))).toHaveLength(1)
    for (const link of links) expect(link.className).toContain('min-h-11')
  })

  it('drops the sections the role cannot open, as the sidebar does', () => {
    renderWithProviders(<AccountingMenu active="customers" />, { role: 'frontdesk' })
    const nav = screen.getByRole('navigation', { name: 'Accounting menu' })
    expect(within(nav).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/invoices'])
  })

  it('reads in Arabic, its accessible name included', () => {
    renderWithProviders(<AccountingMenu active="dashboard" />, { role: 'accountant', language: 'ar' })
    const nav = screen.getByRole('navigation', { name: arabic('Accounting menu') })
    expect(arabic('Accounting menu')).not.toBe('Accounting menu')
    expect(within(nav).getByRole('link', { name: arabic('Vendors') })).toHaveAttribute('href', '/accounts-payable')
    expect(within(nav).getByRole('link', { name: arabic('Dashboard') })).toHaveAttribute('aria-current', 'page')
  })
})

describe('AccountingDashboard', () => {
  it('shows one card per journal with the server figures', async () => {
    renderWithProviders(<AccountingDashboard />, { role: 'accountant', route: '/accounting' })

    const invoices = screen.getByRole('region', { name: 'Customer invoices' })
    expect(await within(invoices).findByText('142,300.50 SAR')).toBeInTheDocument()
    // Only statuses with a balance left count as "to collect".
    expect(within(invoices).getByText('To collect (8)')).toBeInTheDocument()

    const bills = screen.getByRole('region', { name: 'Vendor bills' })
    expect(await within(bills).findByText('96,240.00 SAR')).toBeInTheDocument()
    expect(within(bills).getByText('13,972.50 SAR')).toBeInTheDocument()
    expect(within(bills).getByText('18,400.00 SAR')).toBeInTheDocument()

    const bank = screen.getByRole('region', { name: 'Bank' })
    expect(within(bank).getByText('3')).toBeInTheDocument()
    expect(within(bank).getByRole('link', { name: 'Reconcile' })).toHaveAttribute('href', '/bank-reconciliation')

    const cards = screen.getByRole('region', { name: 'Mada & cards' })
    expect(await within(cards).findByText('6,240.00 SAR')).toBeInTheDocument()

    const cash = screen.getByRole('region', { name: 'Branch cash box' })
    expect(await within(cash).findByText('2,745.50 SAR')).toBeInTheDocument()
    expect(within(cash).getByText('Open')).toBeInTheDocument()

    const misc = screen.getByRole('region', { name: 'Miscellaneous' })
    expect(within(misc).getByText('4')).toBeInTheDocument()

    expect(screen.getByRole('navigation', { name: 'Accounting menu' })).toBeInTheDocument()
  })

  it('draws the month-close rail with the flow map stage names and no step marked done', () => {
    renderWithProviders(<AccountingDashboard />, { role: 'accountant', route: '/accounting' })
    expect(MONTH_CLOSE_STAGES).toEqual(['Bank rec', 'AR / AP review', 'Accruals & depreciation', 'VAT return', 'Lock date'])
    const rail = screen.getByRole('navigation', { name: 'Workflow' })
    expect(within(rail).queryByText('✓')).toBeNull()
    expect(rail.querySelector('[aria-current="step"]')).toBeNull()
    expect(screen.getByText(/Month-close progress is not recorded yet/)).toBeInTheDocument()
  })

  it('keeps a failed journal to its own card', async () => {
    api.payablesSummary.mockReset().mockRejectedValue(new Error('down'))
    renderWithProviders(<AccountingDashboard />, { role: 'accountant', route: '/accounting' })
    const bills = screen.getByRole('region', { name: 'Vendor bills' })
    expect(await within(bills).findByText("Couldn't load this")).toBeInTheDocument()
    const invoices = screen.getByRole('region', { name: 'Customer invoices' })
    expect(await within(invoices).findByText('142,300.50 SAR')).toBeInTheDocument()
  })

  it('shows only the journals the role can open', () => {
    renderWithProviders(<AccountingDashboard />, { role: 'frontdesk', route: '/accounting' })
    expect(screen.getByRole('region', { name: 'Customer invoices' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Vendor bills' })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Bank' })).toBeNull()
  })
})

describe('AccountingDashboard — bank card with nothing imported', () => {
  it('says no statement lines are imported instead of showing zero to reconcile', async () => {
    api.totals = { ...api.totals, bankStatements: 0, 'bankStatements?matched=false': 0 }
    renderWithProviders(<AccountingDashboard />, { role: 'accountant', route: '/accounting' })

    const bank = screen.getByRole('region', { name: 'Bank' })
    expect(await within(bank).findByText('No bank statements yet')).toBeInTheDocument()
    expect(within(bank).queryByText('To reconcile')).toBeNull()
  })
})
