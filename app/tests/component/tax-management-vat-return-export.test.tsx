import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderScreen } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screen below (build-registry.mjs reads this exact form).
 * `vi.mock` is hoisted above every import. */
import { TaxManagement } from '@/screens/finance/TaxManagement'
import { vatReturnCsv } from '@/screens/finance/output-vat'

/** The VAT return export on Tax Management (audit FI13): one CSV carrying the
 *  period's issued invoices and then the period's three figures — output VAT,
 *  input VAT and the net payable.
 *
 *  The three figures are the server's, copied from `GET /accounting/tax/return`.
 *  They must never be a sum of the rows above them. The list is one page of the
 *  invoices the browser holds, it holds no supplier bill, and it holds no debit
 *  or credit note, while the return counts all three — so a total added up in
 *  the browser would be a different number wearing the same name. */

const state = vi.hoisted(() => ({
  live: false,
  invoices: [] as Record<string, unknown>[],
  /* What the first page of `GET /invoices` would hold on its own; null when
   * the first page and the whole collection are the same rows. */
  firstPage: null as Record<string, unknown>[] | null,
  /* How the read of the whole invoice collection stands. */
  invoiceRead: 'loaded' as 'loaded' | 'loading' | 'failed',
  tax: undefined as unknown,
  downloaded: null as { filename: string; csv: string } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return state.live
    },
    get financeReports() {
      return state.live ? ({} as unknown) : null
    },
  }
})

vi.mock('@/data/useCollection', async () => {
  const actual = await vi.importActual<typeof import('@/data/useCollection')>('@/data/useCollection')
  const list = (data: Record<string, unknown>[]) => ({
    data,
    isLoading: false,
    isError: false,
    error: null,
    refetch: () => undefined,
  })
  return {
    ...actual,
    /* The first page alone, as `useCollection` reads it. */
    useCollection: (key: string) => list(key === 'invoices' ? (state.firstPage ?? []) : []),
    /* Every page the API serves, as `useWholeCollection` reads it. */
    useWholeCollection: (key: string) => {
      if (key !== 'invoices') return list([])
      if (state.invoiceRead === 'loaded') return list(state.invoices)
      const failed = state.invoiceRead === 'failed'
      return {
        data: undefined,
        isLoading: !failed,
        isError: failed,
        error: failed ? new Error('offline') : null,
        refetch: () => undefined,
      }
    },
  }
})

vi.mock('@/screens/accounting/useFinanceReports', () => ({
  useTaxReturn: () => state.tax,
  useInvoicesSummary: () => ({ data: null, isLoading: false, error: null, refetch: () => undefined }),
  useTrialBalance: () => ({ data: null, isLoading: false, error: null, refetch: () => undefined }),
}))

vi.mock('@/lib/csv', async () => {
  const actual = await vi.importActual<typeof import('@/lib/csv')>('@/lib/csv')
  return {
    ...actual,
    downloadCsv: (filename: string, csv: string) => {
      state.downloaded = { filename, csv }
      return true
    },
  }
})

/** One issued sale invoice as `GET /invoices` serves it: SAR 100.00 net and
 *  SAR 15.00 VAT, in integer halalas. */
const invoice = (over: Record<string, unknown>) => ({
  _id: 'INV-1',
  _version: 1,
  id: 'INV-1',
  cust: 'Walk-in customer',
  amount: '115.00 SAR',
  due: 'Jul 28, 2026',
  status: 'unpaid',
  subtotalHalalas: 10_000,
  taxHalalas: 1_500,
  discountHalalas: 0,
  totalHalalas: 11_500,
  paidHalalas: 0,
  creditedHalalas: 0,
  creditAppliedHalalas: 0,
  balanceHalalas: 11_500,
  issuedAt: '2025-07-10T09:00:00Z',
  qrCode: null,
  jobCardId: null,
  estimateId: null,
  ...over,
})

/** A server answer: SAR 180.00 of output VAT, SAR 50.00 of input VAT from
 *  posted supplier bills, a net of SAR 130.00 — while the rows in hand hold
 *  only SAR 15.00 of it. */
const answered = (over: Record<string, unknown> = {}) => ({
  data: {
    range: { from: '2025-07-01', to: '2025-07-31' },
    rateBps: 1500,
    invoiceCount: 2,
    taxableSalesHalalas: 120_000,
    grossSalesHalalas: 138_000,
    outputVatHalalas: 18_000,
    inputVatModelled: true,
    inputVatStatus: 'recorded',
    inputVatReason: 'From posted supplier bills dated in the period.',
    inputVatHalalas: 5_000,
    netVatPayableHalalas: 13_000,
    ...over,
  },
  isLoading: false,
  error: null,
  refetch: () => undefined,
})

const loading = () => ({ data: undefined, isLoading: true, error: null, refetch: () => undefined })
const failed = () => ({ data: undefined, isLoading: false, error: new Error('offline'), refetch: () => undefined })

const exportButton = () => screen.getByRole('button', { name: /Export CSV/ })
const lines = () => (state.downloaded?.csv ?? '').split('\r\n')

beforeEach(() => {
  state.live = true
  state.downloaded = null
  state.tax = answered()
  state.invoices = [invoice({})]
  state.firstPage = null
  state.invoiceRead = 'loaded'
})

describe('vatReturnCsv — the document, without a screen', () => {
  const rows = [invoice({}), invoice({ _id: 'INV-2', id: 'INV-2', status: 'paid' })]

  it('carries output VAT, input VAT and the net exactly as the server computed them', () => {
    const csv = vatReturnCsv({ rows, vatPercent: '15.00', taxReturn: answered().data })
    const [header, first, second, blank, returnHeader, totals] = csv.split('\r\n')
    expect(header).toBe('Invoice,Customer,Issued,Status,Net (SAR),VAT 15.00% (SAR),Total (SAR)')
    expect(first).toBe('INV-1,Walk-in customer,2025-07-10,Unpaid,100.00,15.00,115.00')
    expect(second).toBe('INV-2,Walk-in customer,2025-07-10,Paid,100.00,15.00,115.00')
    expect(blank).toBe('')
    expect(returnHeader).toBe('VAT return,From,To,Output VAT (SAR),Input VAT (SAR),Net VAT payable (SAR)')
    expect(totals).toBe('Period totals computed by the server,2025-07-01,2025-07-31,180.00,50.00,130.00')
  })

  it('copies the figures and never adds the rows up', () => {
    /* The two rows hold SAR 30.00 of VAT between them; the return says 180.00. */
    const csv = vatReturnCsv({ rows, vatPercent: '15.00', taxReturn: answered().data })
    expect(csv).toContain(',180.00,50.00,130.00')
    expect(csv).not.toContain(',30.00,')
  })

  it('keeps a negative net, which is a repayment position and not an error', () => {
    const csv = vatReturnCsv({
      rows: [],
      vatPercent: '15.00',
      taxReturn: answered({ outputVatHalalas: 0, inputVatHalalas: 7_500, netVatPayableHalalas: -7_500 }).data,
    })
    const [header, blank, , totals] = csv.split('\r\n')
    expect(header).toBe('Invoice,Customer,Issued,Status,Net (SAR),VAT 15.00% (SAR),Total (SAR)')
    expect(blank).toBe('')
    expect(totals).toBe('Period totals computed by the server,2025-07-01,2025-07-31,0.00,75.00,-75.00')
  })

  it('leaves input VAT and the net empty, not zero, where the server has not recorded them', () => {
    const older = answered({ inputVatModelled: false, inputVatStatus: 'not_recorded', inputVatHalalas: null, netVatPayableHalalas: null })
    const csv = vatReturnCsv({ rows, vatPercent: '15.00', taxReturn: older.data })
    expect(csv.endsWith('2025-07-01,2025-07-31,180.00,,')).toBe(true)
  })

  it('writes every figure to the halala, with no float drift', () => {
    const odd = answered({ outputVatHalalas: 18_001, inputVatHalalas: 4_999, netVatPayableHalalas: 13_002 })
    expect(vatReturnCsv({ rows: [], vatPercent: '15.00', taxReturn: odd.data }).split('\r\n').at(-1)).toBe(
      'Period totals computed by the server,2025-07-01,2025-07-31,180.01,49.99,130.02',
    )
  })

  it('has no return section when the server figures are not in hand', () => {
    const csv = vatReturnCsv({ rows, vatPercent: '15.00', taxReturn: null })
    expect(csv.split('\r\n')).toHaveLength(3)
    expect(csv).not.toContain('VAT return')
  })
})

describe('TaxManagement — the export', () => {
  it('downloads the return with the figures the server computed, not a sum of the rows', () => {
    const { getByRole } = renderScreen(TaxManagement, { role: 'accountant' })
    fireEvent.click(getByRole('button', { name: /Export CSV/ }))

    expect(state.downloaded?.filename).toBe('vat-return.csv')
    expect(lines()).toEqual([
      'Invoice,Customer,Issued,Status,Net (SAR),VAT 15.00% (SAR),Total (SAR)',
      /* The one row on screen holds SAR 15.00; the return reports SAR 180.00. */
      'INV-1,Walk-in customer,2025-07-10,Unpaid,100.00,15.00,115.00',
      '',
      'VAT return,From,To,Output VAT (SAR),Input VAT (SAR),Net VAT payable (SAR)',
      'Period totals computed by the server,2025-07-01,2025-07-31,180.00,50.00,130.00',
    ])
    expect(getByRole('button', { name: /Print/ })).toBeInTheDocument()
  })

  it('ignores the search box: the export carries every issued invoice of the period', () => {
    state.invoices = [
      invoice({}),
      invoice({ _id: 'INV-2', id: 'INV-2', cust: 'Nasser Workshop', status: 'paid' }),
      invoice({ _id: 'INV-3', id: 'INV-3', cust: 'Al Rajhi Fleet', status: 'overdue' }),
    ]
    const { getByRole, queryByRole } = renderScreen(TaxManagement, { role: 'accountant' })
    fireEvent.change(screen.getByLabelText('Search invoices'), { target: { value: 'Nasser' } })

    /* The list is narrowed to the one invoice that matches… */
    expect(getByRole('row', { name: /^INV-2/ })).toBeInTheDocument()
    expect(queryByRole('row', { name: /^INV-1/ })).toBeNull()
    expect(queryByRole('row', { name: /^INV-3/ })).toBeNull()

    /* …and the export is not: its rows are the whole period, in the order the
     * API served them. */
    fireEvent.click(getByRole('button', { name: /Export CSV/ }))
    expect(lines().slice(1, 4).map((line) => line.split(',')[0])).toEqual(['INV-1', 'INV-2', 'INV-3'])
    expect(lines().at(-1)).toBe('Period totals computed by the server,2025-07-01,2025-07-31,180.00,50.00,130.00')
  })

  it('ignores paging: an invoice beyond the first page the API serves is exported too', () => {
    state.invoices = [
      invoice({}),
      invoice({ _id: 'INV-2', id: 'INV-2', status: 'paid' }),
      invoice({ _id: 'INV-3', id: 'INV-3', status: 'overdue' }),
    ]
    /* What page 1 of `GET /invoices` holds on its own: the first invoice. */
    state.firstPage = [state.invoices[0]!]
    const { getByRole } = renderScreen(TaxManagement, { role: 'accountant' })

    fireEvent.click(getByRole('button', { name: /Export CSV/ }))
    expect(lines().slice(1, 4).map((line) => line.split(',')[0])).toEqual(['INV-1', 'INV-2', 'INV-3'])
  })

  it('waits for the return to answer before it exports, and says nothing when it failed', () => {
    state.tax = loading()
    const first = renderScreen(TaxManagement, { role: 'accountant' })
    expect(exportButton()).toBeDisabled()
    expect(state.downloaded).toBeNull()
    first.unmount()

    state.tax = failed()
    renderScreen(TaxManagement, { role: 'accountant' })
    expect(exportButton()).toBeDisabled()
    expect(state.downloaded).toBeNull()
  })

  it.each(['loading', 'failed'] as const)(
    'does not export totals over missing detail: the button is off while the invoices are %s',
    (read) => {
      state.invoiceRead = read
      renderScreen(TaxManagement, { role: 'accountant' })
      expect(exportButton()).toBeDisabled()
      fireEvent.click(exportButton())
      expect(state.downloaded).toBeNull()
    },
  )

  it('exports when the invoices loaded and there are none at all', () => {
    state.invoices = []
    renderScreen(TaxManagement, { role: 'accountant' })
    expect(exportButton()).toBeEnabled()
  })

  it('exports a period that holds no issued invoice, because it still has a return', () => {
    state.invoices = [invoice({ _id: 'INV-DRAFT', id: 'INV-DRAFT', status: 'draft' })]
    renderScreen(TaxManagement, { role: 'accountant' })
    expect(exportButton()).toBeEnabled()
    fireEvent.click(exportButton())
    expect(lines().at(-1)).toBe('Period totals computed by the server,2025-07-01,2025-07-31,180.00,50.00,130.00')
  })
})
