import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { DailyCloseBody } from '@/screens/finance/DailyClose'
import { OverviewView, PeriodTabs, periodRange } from '@/screens/accounting/report-suite/overview'
import { RevenueBoardView } from '@/screens/accounting/report-suite/revenue-board'
import { fillText } from '@/screens/finance/sentence'
import { renderWithProviders, arabic } from './helpers/render'
import type { DailyCloseView } from '@/data/repository/apis-daily-close'
import type { InvoiceSummary } from '@/data/repository'

/** The three workshop-flow boards that read the server: DailyClose,
 *  ReportsHome and RevenueReport. What the API serves is drawn from the
 *  server's own figures; what it does not is an `Unavailable` region, never a
 *  zero and never an invented number. */

const SUMMARY: InvoiceSummary = {
  range: { from: '2026-11-01', to: '2026-11-16' },
  count: 12,
  invoicedHalalas: 1_250_075,
  subtotalHalalas: 1_086_000,
  vatHalalas: 162_900,
  discountHalalas: 0,
  paidHalalas: 900_000,
  outstandingHalalas: 350_075,
  byStatus: [
    { status: 'paid', count: 8, invoicedHalalas: 900_000, outstandingHalalas: 0 },
    { status: 'unpaid', count: 4, invoicedHalalas: 350_075, outstandingHalalas: 350_075 },
  ],
}

/** The same period with its own notes and cash: a payment on an older invoice,
 *  so what was collected is not what was paid on these invoices. */
const PERIOD: InvoiceSummary = {
  ...SUMMARY,
  period: {
    creditNoteCount: 2,
    creditNoteHalalas: 50_075,
    debitNoteCount: 1,
    debitNoteHalalas: 20_000,
    netInvoicedHalalas: 1_220_000,
    receivedHalalas: 990_000,
    refundedHalalas: 10_000,
    collectedHalalas: 980_000,
  },
}

const DAY: DailyCloseView = {
  businessDate: '2026-11-16',
  branchId: 'br_1',
  expected: {
    cashHalalas: 354_259,
    cardHalalas: 1_200_131,
    transferHalalas: 185_935,
    otherHalalas: 0,
    invoiceCount: 5,
    paymentCount: 6,
  },
  close: null,
}

const noHeader = () => null

describe('Cash the reader may not see', () => {
  it('is unavailable, never a zero, while the notes are still shown', () => {
    const withheld: InvoiceSummary = {
      ...PERIOD,
      period: { ...PERIOD.period!, receivedHalalas: null, refundedHalalas: null, collectedHalalas: null },
    }
    renderWithProviders(<OverviewView summary={withheld} reason="" />, { role: 'owner' })
    const region = screen.getAllByRole('group', { name: 'Collected' })[0]
    expect(within(region).getByText('Not available yet')).toBeTruthy()
    expect(screen.getAllByText(/12,200\.00/).length).toBeGreaterThan(0)
  })
})

describe('DailyClose board', () => {
  it('shows the server sums and marks every region the API has no data for as unavailable', () => {
    renderWithProviders(<DailyCloseBody view={DAY} header={noHeader} picker={null} />, { role: 'owner' })
    // Real data: the cash expected figure and the card/transfer sums.
    expect(screen.getAllByText(/3,542\.59/).length).toBeGreaterThan(0)
    expect(screen.getByText(/12,001\.31/)).toBeTruthy()
    expect(screen.getByText(/1,859\.35/)).toBeTruthy()
    // Not served: float, terminal batch, bank confirmation, receipts, collected total.
    for (const label of [
      'Opening float',
      'Terminal batch',
      'Bank-confirmed',
      'Receipts of the day',
      'Collected today',
    ]) {
      const region = screen.getAllByRole('group', { name: label })[0]
      expect(within(region).getByText('Not available yet')).toBeTruthy()
    }
  })

  it('does not show a variance until a count is entered', () => {
    renderWithProviders(<DailyCloseBody view={DAY} header={noHeader} picker={null} />, { role: 'owner' })
    const status = screen.getByRole('status', { name: 'Variance' })
    expect(within(status).getByText('Enter the counted cash to see the variance.')).toBeTruthy()
  })

  it('shows the close report number as unavailable on a closed day', () => {
    const closed: DailyCloseView = {
      ...DAY,
      close: {
        id: 'dc_1',
        orgId: 'org_1',
        branchId: 'br_1',
        businessDate: '2026-11-16',
        openedBy: null,
        closedBy: null,
        expectedCashHalalas: 354_259,
        countedCashHalalas: 354_259,
        varianceHalalas: 0,
        cardTotalHalalas: 1_200_131,
        transferTotalHalalas: 185_935,
        invoiceCount: 5,
        status: 'closed',
        note: null,
        closedAt: '2026-11-16T18:00:00.000Z',
        version: 2,
      },
    }
    renderWithProviders(<DailyCloseBody view={closed} header={noHeader} picker={null} />, { role: 'owner' })
    const region = screen.getByRole('group', { name: 'Close report number' })
    expect(within(region).getByText('Not available yet')).toBeTruthy()
  })

  it('translates the unavailable labels into Arabic', () => {
    renderWithProviders(<DailyCloseBody view={DAY} header={noHeader} picker={null} />, {
      role: 'owner',
      language: 'ar',
    })
    expect(screen.getAllByRole('group', { name: arabic('Opening float') }).length).toBeGreaterThan(0)
    expect(arabic('Not available yet')).not.toBe('Not available yet')
  })
})

describe('ReportsHome board', () => {
  it('draws the period totals the server computed, and no figures it does not serve', () => {
    renderWithProviders(<OverviewView summary={SUMMARY} reason="" />, { role: 'owner' })
    expect(screen.getByText(/12,500\.75/)).toBeTruthy()
    expect(screen.getByText('12')).toBeTruthy()
    for (const label of ['Gross margin', 'Bay utilisation', 'Customer satisfaction', 'Daily revenue']) {
      const region = screen.getByRole('group', { name: label })
      expect(within(region).getByText('Not available yet')).toBeTruthy()
    }
  })

  it('shows the cash paid in the period, never what was ever paid on its invoices', () => {
    const { unmount } = renderWithProviders(<OverviewView summary={PERIOD} reason="" />, { role: 'owner' })
    for (const amount of [/9,800\.00/, /500\.75/, /12,200\.00/]) expect(screen.getAllByText(amount).length).toBeGreaterThan(0)
    expect(screen.queryByRole('group', { name: 'Collected' })).toBeNull()
    unmount()

    renderWithProviders(<OverviewView summary={SUMMARY} reason="" />, { role: 'owner' })
    for (const label of ['Collected', 'Credit notes', 'Net invoiced']) {
      expect(within(screen.getByRole('group', { name: label })).getByText(/did not send/)).toBeTruthy()
    }
  })

  it('lists the notes and the cash of the period beside the invoiced totals', () => {
    renderWithProviders(<RevenueBoardView summary={PERIOD} />, { role: 'owner', language: 'ar' })
    const totals = screen.getByRole('complementary', { name: arabic('Period totals') })
    const value = (label: string) => within(totals).getByText(arabic(label)).nextElementSibling?.textContent
    expect(value('Paid on these invoices')).toContain('9,000.00')
    expect(value('Debit notes')).toContain('200.00')
    expect(value('Credit notes')).toContain('500.75')
    expect(value('Net invoiced')).toContain('12,200.00')
    expect(value('Collected in the period')).toContain('9,800.00')
  })

  it('marks the totals unavailable when there is no API', () => {
    renderWithProviders(<OverviewView reason="No API" />, { role: 'owner' })
    for (const label of ['Invoiced (incl. VAT)', 'Invoices', 'Collected', 'Invoiced by status']) {
      expect(within(screen.getByRole('group', { name: label })).getByText('No API')).toBeTruthy()
    }
  })

  it('keeps the status split apart from the service mix the server does not serve, with translated labels', () => {
    renderWithProviders(<OverviewView summary={SUMMARY} reason="" />, { role: 'owner', language: 'ar' })
    // The board's revenue mix is by service line: not served, so not a status split.
    const mix = screen.getByRole('group', { name: arabic('Revenue mix') })
    expect(within(mix).getByText(arabic('Not available yet'))).toBeTruthy()
    // The status split is labelled from the key map, never the raw `paid`.
    expect(screen.queryByText(/paid/)).toBeNull()
    expect(screen.getByText(fillText(arabic('{status}: {count} invoices'), { status: arabic('Paid'), count: 8 }))).toBeTruthy()
    expect(screen.getByRole('group', { name: new RegExp(arabic('Suggestions')) })).toBeTruthy()
  })

  it('draws the period tabs as 44px targets', () => {
    renderWithProviders(<PeriodTabs value="month" onChange={() => undefined} />, { role: 'owner' })
    for (const tab of screen.getAllByRole('tab')) expect(tab.className).toContain('min-h-11')
  })

  it('bounds each period by the calendar, ending today', () => {
    const now = new Date(2026, 10, 16)
    expect(periodRange('month', now)).toEqual({ from: '2026-11-01', to: '2026-11-16' })
    expect(periodRange('quarter', now)).toEqual({ from: '2026-10-01', to: '2026-11-16' })
    expect(periodRange('year', now)).toEqual({ from: '2026-01-01', to: '2026-11-16' })
  })
})

describe('RevenueReport board', () => {
  it('lists the server split by status and marks service, margin and branch regions unavailable', () => {
    renderWithProviders(<RevenueBoardView summary={SUMMARY} />, { role: 'owner' })
    const table = screen.getByRole('table', { name: 'Invoiced by status' })
    expect(within(table).getByText('Paid')).toBeTruthy()
    expect(within(table).getByText('Unpaid')).toBeTruthy()
    // The unpaid row: invoiced and outstanding are both the server's 3,500.75.
    expect(within(table).getAllByText(/3,500\.75/)).toHaveLength(2)
    for (const label of ['Revenue by service', 'Margin and change', 'Branch comparison']) {
      expect(within(screen.getByRole('group', { name: label })).getByText('Not available yet')).toBeTruthy()
    }
    // The count is a left-to-right mono figure inside the translated sentence.
    const count = screen.getByText('12')
    expect(count).toHaveAttribute('dir', 'ltr')
    expect(count.parentElement).toHaveTextContent('12 invoices in range')
  })

  it('labels an empty or unknown status instead of crashing or echoing it', () => {
    const odd: InvoiceSummary = {
      ...SUMMARY,
      byStatus: [
        { status: '', count: 1, invoicedHalalas: 100, outstandingHalalas: 100 },
        { status: 'paid', count: 8, invoicedHalalas: 900_000, outstandingHalalas: 0 },
      ],
    }
    renderWithProviders(<RevenueBoardView summary={odd} />, { role: 'owner' })
    const table = screen.getByRole('table', { name: 'Invoiced by status' })
    expect(within(table).getByText('Unknown status')).toBeTruthy()
    expect(within(table).getByText('Paid')).toBeTruthy()
  })
})
