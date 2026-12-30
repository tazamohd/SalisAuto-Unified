import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { arabic, renderScreen } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screen below (build-registry.mjs reads this exact form).
 * `vi.mock` is hoisted above every import. */
import { TaxManagement } from '@/screens/finance/TaxManagement'
import { inIssuedRange, issuedDay, outputVatRows } from '@/screens/finance/output-vat'

/** The output-VAT list on Tax Management (audit RAC11). It lists issued sale
 *  invoices and nothing else, carries a status column, and dates a row by the
 *  day it was issued — never by the due date, which it used to print for any
 *  row that had no issue date. The population is the tax return's own, so the
 *  rows and the figures of `GET /accounting/tax/return` agree for a period. */

const state = vi.hoisted(() => ({
  invoices: [] as Record<string, unknown>[],
  downloaded: null as { filename: string; csv: string } | null,
}))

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
    /* The screen reads invoices through `useWholeCollection` — every page the
     * API serves — and the tax rates through `useCollection`. */
    useCollection: (key: string) => list([]),
    useWholeCollection: (key: string) => list(key === 'invoices' ? state.invoices : []),
  }
})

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

/** One sale invoice as `GET /invoices` serves it: SAR 100.00 net + SAR 15.00
 *  VAT, in integer halalas (100 to the riyal). */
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
  issuedAt: '2025-06-10T09:00:00Z',
  qrCode: null,
  jobCardId: null,
  estimateId: null,
  ...over,
})

const ISSUED = ['unpaid', 'partial', 'paid', 'overdue', 'credited'] as const
const NOT_ISSUED = ['draft', 'cancelled', 'pending_clearance', 'rejected'] as const

beforeEach(() => {
  state.downloaded = null
  state.invoices = [
    ...ISSUED.map((status) => invoice({ _id: `ISSUED-${status}`, id: `ISSUED-${status}`, status })),
    ...NOT_ISSUED.map((status) => invoice({ _id: `SKIPPED-${status}`, id: `SKIPPED-${status}`, status })),
    invoice({ _id: 'SKIPPED-legacy', id: 'SKIPPED-legacy', status: 'a_status_this_build_does_not_know' }),
  ]
})

/** The output-VAT table, by its caption in the language being rendered. */
const outputVatTable = (name = 'Output VAT by invoice') => screen.getByRole('table', { name })
const row = (id: string, name?: string) => within(outputVatTable(name)).getByRole('row', { name: new RegExp(id) })

describe('output-vat.ts — the rule, without a screen', () => {
  it('carries output VAT for an issued invoice and for nothing else', () => {
    for (const status of ISSUED) expect(outputVatRows([{ ...invoice({}), status }], { query: '', from: '', to: '' }), status).toHaveLength(1)
    for (const status of NOT_ISSUED) expect(outputVatRows([{ ...invoice({}), status }], { query: '', from: '', to: '' }), status).toHaveLength(0)
    /* A status this build does not recognise is left out of a filing list. */
    expect(outputVatRows([invoice({ status: 'settled' })], { query: '', from: '', to: '' })).toHaveLength(0)
  })

  it('reads the issue day in Riyadh, the way the tax return does', () => {
    /* 22:30Z on 30 June is 01:30 on 1 July in Riyadh: a July supply. */
    expect(issuedDay(invoice({ issuedAt: '2025-06-30T22:30:00Z' }))).toBe('2025-07-01')
    /* 20:00Z on 31 May is 23:00 on 31 May: still May. */
    expect(issuedDay(invoice({ issuedAt: '2025-05-31T20:00:00Z' }))).toBe('2025-05-31')
    /* Midnight in Riyadh is three hours behind the same day in UTC. */
    expect(issuedDay(invoice({ issuedAt: '2025-03-01T00:30:00Z' }))).toBe('2025-03-01')
  })

  it('answers null, and never another date, for a row with no issue date', () => {
    expect(issuedDay(invoice({ issuedAt: null, due: 'Jul 28, 2026' }))).toBeNull()
    expect(issuedDay(invoice({ issuedAt: undefined, due: 'Jul 28, 2026' }))).toBeNull()
    expect(issuedDay(invoice({ issuedAt: 'not a date' }))).toBeNull()
  })

  it('puts an undated invoice outside any dated range, and inside no range at all', () => {
    expect(inIssuedRange(null, '', '')).toBe(true)
    expect(inIssuedRange(null, '2025-07-01', '2025-07-31')).toBe(false)
    expect(inIssuedRange(null, '', '2025-07-31')).toBe(false)
    expect(inIssuedRange(null, '2025-07-01', '')).toBe(false)
    /* Both bounds are inclusive. */
    expect(inIssuedRange('2025-07-01', '2025-07-01', '2025-07-31')).toBe(true)
    expect(inIssuedRange('2025-07-31', '2025-07-01', '2025-07-31')).toBe(true)
    expect(inIssuedRange('2025-06-30', '2025-07-01', '2025-07-31')).toBe(false)
    expect(inIssuedRange('2025-08-01', '2025-07-01', '2025-07-31')).toBe(false)
  })
})

describe('TaxManagement — the output-VAT list', () => {
  it('lists every issued sale invoice and nothing else', () => {
    renderScreen(TaxManagement, { role: 'accountant' })
    for (const status of ISSUED) expect(row(`ISSUED-${status}`)).toBeInTheDocument()
    for (const status of NOT_ISSUED) expect(screen.queryByText(`SKIPPED-${status}`)).not.toBeInTheDocument()
    expect(screen.queryByText('SKIPPED-legacy')).not.toBeInTheDocument()
    expect(within(outputVatTable()).getAllByRole('row')).toHaveLength(ISSUED.length + 1)
  })

  it('carries a status column, with the word on every row', () => {
    renderScreen(TaxManagement, { role: 'accountant' })
    expect(within(outputVatTable()).getByRole('columnheader', { name: 'Status' })).toBeInTheDocument()
    const labels: Record<(typeof ISSUED)[number], string> = {
      unpaid: 'Unpaid',
      partial: 'Partial',
      paid: 'Paid',
      overdue: 'Overdue',
      credited: 'Credited in full',
    }
    for (const [status, label] of Object.entries(labels) as [(typeof ISSUED)[number], string][]) {
      expect(within(row(`ISSUED-${status}`)).getByText(label)).toBeInTheDocument()
    }
  })

  it('names each status in Arabic', () => {
    renderScreen(TaxManagement, { role: 'accountant', language: 'ar' })
    const table = arabic('Output VAT by invoice')
    expect(within(outputVatTable(table)).getByRole('columnheader', { name: arabic('Status') })).toBeInTheDocument()
    expect(within(row('ISSUED-paid', table)).getByText(arabic('Paid'))).toBeInTheDocument()
    expect(within(row('ISSUED-overdue', table)).getByText(arabic('Overdue'))).toBeInTheDocument()
  })

  it('prints the day an invoice was issued, in Riyadh — never the due date', () => {
    state.invoices = [
      /* Issued at 01:30 on 1 July Riyadh time; the UTC day is 30 June. */
      invoice({ _id: 'INV-JULY', id: 'INV-JULY', issuedAt: '2025-06-30T22:30:00Z', due: 'Jun 30, 2025' }),
    ]
    renderScreen(TaxManagement, { role: 'accountant' })
    expect(within(row('INV-JULY')).getByText('2025-07-01')).toBeInTheDocument()
    expect(within(row('INV-JULY')).queryByText('Jun 30, 2025')).not.toBeInTheDocument()
  })

  it('shows an em dash, not the due date, for an issued invoice with no issue date', () => {
    state.invoices = [invoice({ _id: 'INV-UNDATED', id: 'INV-UNDATED', issuedAt: null, due: 'Jul 28, 2026' })]
    renderScreen(TaxManagement, { role: 'accountant' })
    const cells = within(row('INV-UNDATED')).getAllByRole('cell')
    expect(cells[2]).toHaveTextContent('—')
    expect(within(row('INV-UNDATED')).queryByText('Jul 28, 2026')).not.toBeInTheDocument()
  })

  it('reads a chosen range by issue day, inclusive, and leaves an undated invoice out of it', () => {
    state.invoices = [
      invoice({ _id: 'INV-FIRST', id: 'INV-FIRST', issuedAt: '2025-06-30T22:30:00Z' }),
      invoice({ _id: 'INV-LAST', id: 'INV-LAST', issuedAt: '2025-07-31T18:00:00Z' }),
      /* 21:00Z on 31 July is midnight on 1 August in Riyadh. */
      invoice({ _id: 'INV-AUGUST', id: 'INV-AUGUST', issuedAt: '2025-07-31T21:00:00Z' }),
      invoice({ _id: 'INV-UNDATED', id: 'INV-UNDATED', issuedAt: null, due: 'Jul 15, 2025' }),
    ]
    renderScreen(TaxManagement, { role: 'accountant' })
    expect(row('INV-UNDATED')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('From date'), { target: { value: '2025-07-01' } })
    fireEvent.change(screen.getByLabelText('To date'), { target: { value: '2025-07-31' } })

    expect(row('INV-FIRST')).toBeInTheDocument()
    expect(row('INV-LAST')).toBeInTheDocument()
    expect(screen.queryByText('INV-AUGUST')).not.toBeInTheDocument()
    expect(screen.queryByText('INV-UNDATED')).not.toBeInTheDocument()
  })

  it('exports the status and the issue day, and leaves an undated issue date empty', () => {
    state.invoices = [
      invoice({ _id: 'INV-JULY', id: 'INV-JULY', issuedAt: '2025-06-30T22:30:00Z', due: 'Jun 30, 2025', status: 'paid' }),
      invoice({ _id: 'INV-UNDATED', id: 'INV-UNDATED', issuedAt: null, due: 'Jul 28, 2026' }),
      invoice({ _id: 'INV-DRAFT', id: 'INV-DRAFT', status: 'draft' }),
    ]
    const { getByRole } = renderScreen(TaxManagement, { role: 'accountant' })
    fireEvent.click(getByRole('button', { name: /Export CSV/ }))

    expect(state.downloaded?.filename).toBe('vat-return.csv')
    /* A build with no API has no server figures to carry, so the document is
     * the invoice rows and nothing else. */
    const lines = (state.downloaded?.csv ?? '').split('\r\n')
    expect(lines).toHaveLength(3)
    expect(lines[0]).toBe('Invoice,Customer,Issued,Status,Net (SAR),VAT 15.00% (SAR),Total (SAR)')
    /* The due date is nowhere in the document. */
    expect(lines[1]).toBe('INV-JULY,Walk-in customer,2025-07-01,Paid,100.00,15.00,115.00')
    expect(lines[2]).toBe('INV-UNDATED,Walk-in customer,,Unpaid,100.00,15.00,115.00')
    expect(state.downloaded?.csv).not.toContain('Jun 30, 2025')
    expect(state.downloaded?.csv).not.toContain('Jul 28, 2026')
    expect(state.downloaded?.csv).not.toContain('INV-DRAFT')
  })
})
