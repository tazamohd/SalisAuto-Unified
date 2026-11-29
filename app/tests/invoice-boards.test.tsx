import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { arabic, renderScreen } from './helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { AccountsReceivable } from '@/screens/accounting/AccountsReceivable'

/** The reskinned finance boards: Invoices, InvoiceDetail and Receivables.
 *
 *  Pinned here: the board regions that have real data (the ZATCA tile and
 *  column, the Job column, the server's four ageing tiles, and — live audit
 *  M11 — Collected today from the daily close's per-tender day totals), the
 *  regions that have none and say so (invoiced today, credit limits and hold
 *  credit) instead of drawing zeros, that no coming-soon note announces the
 *  credit note, and that the invoice page takes a payment on the routed page
 *  rather than in a dialog. */

const rows = vi.hoisted(() => ({
  invoices: [] as Record<string, unknown>[],
  jobs: [] as Record<string, unknown>[],
  invoiceLines: [] as Record<string, unknown>[],
  invoicePayments: [] as Record<string, unknown>[],
}))

vi.mock('@/data/useCollection', async () => {
  const actual = await vi.importActual<typeof import('@/data/useCollection')>('@/data/useCollection')
  const result = (key: string) => ({
    data: (rows as Record<string, unknown[]>)[key] ?? [],
    isLoading: false,
    isError: false,
    error: null,
    refetch: () => undefined,
  })
  return {
    ...actual,
    useCollection: result,
    useWholeCollection: result,
    useEntity: (key: string, id?: string) => ({
      data: ((rows as Record<string, Record<string, unknown>[]>)[key] ?? []).find((r) => r.id === id || r._id === id),
      isLoading: false,
      error: null,
      refetch: () => undefined,
    }),
  }
})

const aging = vi.hoisted(() => ({
  data: undefined as unknown,
}))
const invoiceSummary = vi.hoisted(() => ({
  data: undefined as unknown,
}))
vi.mock('@/screens/accounting/useFinanceReports', async () => {
  const actual = await vi.importActual<typeof import('@/screens/accounting/useFinanceReports')>(
    '@/screens/accounting/useFinanceReports',
  )
  const idle = { isLoading: false, isError: false, error: null, refetch: () => undefined }
  return {
    ...actual,
    useAging: () => ({ ...idle, data: aging.data }),
    useInvoicesSummary: () => ({ ...idle, data: invoiceSummary.data }),
  }
})

/* «Collected today» (live audit, M11) reads `GET /daily-close` through its
 * module-level client, which is null in a test build. The getter lets one test
 * stand a live daily close up without inventing one for the rest. */
const dailyClose = vi.hoisted(() => ({ enabled: false, view: undefined as unknown }))
vi.mock('@/data/repository/apis-daily-close', async () => {
  const actual = await vi.importActual<typeof import('@/data/repository/apis-daily-close')>(
    '@/data/repository/apis-daily-close',
  )
  return {
    ...actual,
    get dailyCloseApi() {
      if (!dailyClose.enabled) return null
      return {
        get: async () => dailyClose.view,
        save: async () => {
          throw new Error('not saved in these tests')
        },
      }
    },
  }
})

const navigateSpy = vi.hoisted(() => vi.fn())
vi.mock('react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router')>()
  return { ...actual, useNavigate: () => navigateSpy }
})

const today = new Date().toISOString()
const invoice = (over: Record<string, unknown>) => ({
  _id: '01JX0000000000000000000001',
  id: 'INV-2026-0901',
  cust: 'Fleet Co',
  amount: 'SAR 1,150',
  due: '2026-12-31',
  status: 'unpaid',
  subtotalHalalas: 100_000,
  taxHalalas: 15_000,
  discountHalalas: 0,
  totalHalalas: 115_000,
  paidHalalas: 0,
  balanceHalalas: 115_000,
  issuedAt: today,
  jobCardId: '01JXJOB00000000000000000001',
  zatcaStatus: 'cleared',
  ...over,
})

beforeEach(() => {
  rows.invoices = [
    invoice({}),
    invoice({ _id: '2', id: 'INV-2026-0902', status: 'paid', paidHalalas: 115_000, balanceHalalas: 0, zatcaStatus: 'pending_clearance', jobCardId: null, issuedAt: '2020-01-02T08:00:00.000Z' }),
  ]
  rows.jobs = [{ _id: '01JXJOB00000000000000000001', id: 'JC-26-04181' }]
  rows.invoiceLines = []
  rows.invoicePayments = []
  aging.data = undefined
  invoiceSummary.data = undefined
  dailyClose.enabled = false
  dailyClose.view = undefined
})

/** The not-available value slot inside a KPI tile. The tile itself is also a
 *  group named by its label, so the slot is the one `Unavailable` marks. */
function valueSlot(label: string): HTMLElement {
  const slot = screen
    .getAllByRole('group', { name: label })
    .find((element) => element.getAttribute('data-unavailable') === 'true')
  if (!slot) throw new Error(`no not-available value slot named ${label}`)
  return slot
}

/** `GET /invoices/summary` as the server shapes it: outstanding per status
 *  over every invoice in scope — deliberately not what the two loaded rows
 *  would add up to, so a browser-side sum cannot pass. */
const SERVER_SUMMARY = {
  range: { from: null, to: null },
  count: 40,
  invoicedHalalas: 9_000_000,
  subtotalHalalas: 7_826_087,
  vatHalalas: 1_173_913,
  discountHalalas: 0,
  paidHalalas: 6_000_000,
  outstandingHalalas: 3_100_000,
  byStatus: [
    { status: 'draft', count: 2, invoicedHalalas: 100_000, outstandingHalalas: 100_000 },
    { status: 'unpaid', count: 10, invoicedHalalas: 2_000_000, outstandingHalalas: 2_000_000 },
    { status: 'partial', count: 3, invoicedHalalas: 900_000, outstandingHalalas: 500_000 },
    { status: 'overdue', count: 5, invoicedHalalas: 500_000, outstandingHalalas: 500_000 },
    { status: 'paid', count: 20, invoicedHalalas: 5_500_000, outstandingHalalas: 0 },
  ],
}
afterEach(() => vi.clearAllMocks())

describe('Invoices board', () => {
  it('shows the Job code and each invoice’s ZATCA state in words', async () => {
    const { Invoices } = await import('@/screens/finance/Invoices')
    renderScreen(Invoices, { role: 'owner' })
    const table = screen.getByRole('table', { name: 'Invoices' })
    const first = within(table).getByRole('row', { name: /INV-2026-0901/ })
    expect(within(first).getByText('JC-26-04181')).toBeInTheDocument()
    expect(within(first).getByText('ZATCA: cleared')).toBeInTheDocument()
    const second = within(table).getByRole('row', { name: /INV-2026-0902/ })
    expect(within(second).getByText('ZATCA: pending clearance')).toBeInTheDocument()
  })

  it('adds no invoice rows up: invoiced today is not available, and the ZATCA tile counts', async () => {
    const { Invoices } = await import('@/screens/finance/Invoices')
    renderScreen(Invoices, { role: 'owner' })
    // One invoice was issued today (1,150.00), but a sum of loaded rows is
    // the browser's figure, not the server's, so the tile says so instead.
    const today = valueSlot('Invoiced today')
    expect(within(today).getByText('Not available yet')).toBeInTheDocument()
    expect(screen.queryByText(/invoices issued today/)).not.toBeInTheDocument()
    expect(screen.queryByText('1,150.00')).not.toBeInTheDocument()
    expect(screen.getByText('1 / 2')).toBeInTheDocument()
  })

  it('reads outstanding and its overdue part from the server summary, payable statuses only', async () => {
    invoiceSummary.data = SERVER_SUMMARY
    const { Invoices } = await import('@/screens/finance/Invoices')
    renderScreen(Invoices, { role: 'owner' })
    // unpaid 20,000 + partial 5,000 + overdue 5,000; the draft is not owed.
    expect(screen.getByText('30,000.00')).toBeInTheDocument()
    expect(screen.getByText(/of it overdue/)).toHaveTextContent('5,000.00')
  })

  it('says outstanding needs the live server when there is no summary', async () => {
    const { Invoices } = await import('@/screens/finance/Invoices')
    renderScreen(Invoices, { role: 'owner' })
    expect(within(valueSlot('Outstanding')).getByText('Needs the live server')).toBeInTheDocument()
  })

  it('sums the server’s daily-close buckets into Collected today when the live read is there', async () => {
    dailyClose.enabled = true
    dailyClose.view = {
      businessDate: '2026-11-29',
      branchId: '01JXBRANCH0000000000000001',
      expected: {
        cashHalalas: 50_000,
        cardHalalas: 30_000,
        transferHalalas: 20_000,
        otherHalalas: 0,
        invoiceCount: 3,
        paymentCount: 4,
      },
      close: null,
    }
    const { Invoices } = await import('@/screens/finance/Invoices')
    renderScreen(Invoices, { role: 'owner' })
    // 500 + 300 + 200 SAR, the server's own per-tender day totals.
    expect(await screen.findByText('1,000.00')).toBeInTheDocument()
    expect(screen.getAllByText('Collected today').length).toBeGreaterThan(0)
    expect(screen.getByText('Cash, cards and transfers recorded today.')).toBeInTheDocument()
  })

  it('draws no Collected today tile and no coming-soon note without the live daily close (live audit, M11)', async () => {
    const { Invoices } = await import('@/screens/finance/Invoices')
    renderScreen(Invoices, { role: 'owner' })
    /* The banner this pinned («Collected today and the credit note are not
     * available yet») was an unfinished feature announced to users; it is
     * gone, and so is any zero standing in for the figure. */
    expect(
      screen.queryByText('Collected today and the credit note are not available yet'),
    ).not.toBeInTheDocument()
    expect(screen.queryByText('Collected today')).not.toBeInTheDocument()
    expect(screen.queryByText(/credit note/i)).not.toBeInTheDocument()
  })

  it('filters by status tab and by period over the loaded register', async () => {
    const user = userEvent.setup()
    const { Invoices } = await import('@/screens/finance/Invoices')
    renderScreen(Invoices, { role: 'owner' })
    await user.click(screen.getByRole('radio', { name: 'Paid' }))
    const table = screen.getByRole('table', { name: 'Invoices' })
    expect(within(table).queryByText('INV-2026-0901')).not.toBeInTheDocument()
    expect(within(table).getByText('INV-2026-0902')).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'All' }))
    await user.selectOptions(screen.getByLabelText('Period'), 'today')
    expect(within(table).getByText('INV-2026-0901')).toBeInTheDocument()
    expect(within(table).queryByText('INV-2026-0902')).not.toBeInTheDocument()
  })

  it('carries no coming-soon note in Arabic either (live audit, M11)', async () => {
    const { Invoices } = await import('@/screens/finance/Invoices')
    renderScreen(Invoices, { role: 'owner', language: 'ar' })
    expect(
      screen.queryByText(arabic('Collected today and the credit note are not available yet')),
    ).not.toBeInTheDocument()
  })
})

describe('InvoiceDetail board', () => {
  it('takes a payment on the routed page, not in a dialog', async () => {
    const user = userEvent.setup()
    const { InvoiceDetail } = await import('@/screens/finance/InvoiceDetail')
    renderScreen(InvoiceDetail, { role: 'owner', route: '/invoice-detail?id=INV-2026-0901' })
    await user.click(screen.getByRole('button', { name: /Record payment/ }))
    expect(navigateSpy).toHaveBeenCalledWith('/invoice-payment?id=INV-2026-0901')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('draws the board’s document: job link, lines tab and the unavailable letterhead', async () => {
    const { InvoiceDetail } = await import('@/screens/finance/InvoiceDetail')
    renderScreen(InvoiceDetail, { role: 'owner', route: '/invoice-detail?id=INV-2026-0901' })
    expect(screen.getByRole('tab', { name: /Line items/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'JC-26-04181' })).toBeInTheDocument()
    expect(
      screen.getByText('The workshop letterhead and the vehicle are not available yet'),
    ).toBeInTheDocument()
    expect(screen.getByText('Sending by WhatsApp is not available yet')).toBeInTheDocument()
  })

  it('heads the log «Activity» as the board does, naming the method from the contract and the date as recorded', async () => {
    rows.invoicePayments = [{ date: '2026-11-01', method: 'Cash', ref: 'PAY-1', amountHalalas: 50_000 }]
    const { InvoiceDetail } = await import('@/screens/finance/InvoiceDetail')
    renderScreen(InvoiceDetail, { role: 'owner', route: '/invoice-detail?id=INV-2026-0901', language: 'ar' })
    expect(screen.getByRole('heading', { name: /السجل/ })).toBeInTheDocument()
    expect(screen.queryByText(/Chatter/)).not.toBeInTheDocument()
    /* The recorded day, read in the language of the page: the screen puts
     * the stored date through `formatDate` now, where it used to print the
     * ISO string the server stores. Still `dir="ltr"`, and still Gregorian
     * with Western digits -- that is what `dateLocale('ar')` spells out. */
    const date = screen.getByText('1 نوفمبر 2026')
    expect(date).toHaveAttribute('dir', 'ltr')
    expect(date.parentElement).toHaveTextContent('نقدًا')
  })
})

describe('Receivables board', () => {
  it('prints the server’s ageing as four tiles, and the unavailable credit panel', async () => {
    aging.data = {
      side: 'receivable',
      asOf: '2026-11-16',
      totalHalalas: 1_700_00,
      openCount: 4,
      buckets: [
        { bucket: 'current', count: 1, balanceHalalas: 100_000 },
        { bucket: 'd1_30', count: 1, balanceHalalas: 50_000 },
        { bucket: 'd31_60', count: 1, balanceHalalas: 20_000 },
        { bucket: 'd61_90', count: 0, balanceHalalas: 0 },
        { bucket: 'd90_plus', count: 1, balanceHalalas: 30_000 },
      ],
      partners: [
        {
          partnerId: null,
          partnerName: 'Fleet Co',
          totalHalalas: 200_000,
          buckets: [
            { bucket: 'current', count: 1, balanceHalalas: 100_000 },
            { bucket: 'd1_30', count: 1, balanceHalalas: 50_000 },
            { bucket: 'd31_60', count: 1, balanceHalalas: 20_000 },
            { bucket: 'd61_90', count: 0, balanceHalalas: 0 },
            { bucket: 'd90_plus', count: 1, balanceHalalas: 30_000 },
          ],
        },
      ],
    }
    const user = userEvent.setup()
    const { AccountsReceivable } = await import('@/screens/accounting/AccountsReceivable')
    renderScreen(AccountsReceivable, { role: 'owner' })
    const ageing = screen.getByRole('region', { name: 'Receivables ageing' })
    // 0–30 is the server's not-yet-due and 1–30 balances shown as one tile.
    expect(within(ageing).getByText('1,500.00 SAR')).toBeInTheDocument()
    expect(within(ageing).getByText('200.00 SAR')).toBeInTheDocument()
    expect(within(ageing).getByText('300.00 SAR')).toBeInTheDocument()
    expect(
      screen.getByText('Credit limits, credit terms, Hold credit and Statement are not available yet'),
    ).toBeInTheDocument()

    // Picking the 31–60 tile keeps the account that has money in it.
    await user.click(within(ageing).getByRole('button', { name: /31–60/ }))
    const accounts = screen.getByRole('region', { name: 'Customer accounts' })
    expect(within(accounts).getByText('Fleet Co')).toBeInTheDocument()
    expect(within(accounts).getByText('200.00 SAR')).toBeInTheDocument()
  })

  it('titles the page as the board and counts open invoices from the server, not the loaded page', async () => {
    invoiceSummary.data = SERVER_SUMMARY
    const { AccountsReceivable } = await import('@/screens/accounting/AccountsReceivable')
    renderScreen(AccountsReceivable, { role: 'owner' })
    expect(screen.getByRole('heading', { level: 1, name: 'Receivables' })).toBeInTheDocument()
    // unpaid 10 + partial 3 + overdue 5 on the server; one open row is loaded.
    expect(screen.getByText('18')).toBeInTheDocument()
    // The due date is the record's, formatted for the reader and
    // left-to-right. This screen renders in English here, so it reads as an
    // English date; on an Arabic page the same call gives an Arabic one.
    const table = screen.getByRole('table', { name: 'Outstanding receivable invoices' })
    expect(within(table).getByText('Dec 31, 2026')).toHaveAttribute('dir', 'ltr')
  })

  it('says ageing is not available when the API gives none, rather than showing zeros', async () => {
    const { AccountsReceivable } = await import('@/screens/accounting/AccountsReceivable')
    renderScreen(AccountsReceivable, { role: 'owner' })
    expect(screen.getByText('Ageing is not available yet')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Receivables ageing' })).not.toBeInTheDocument()
  })
})
