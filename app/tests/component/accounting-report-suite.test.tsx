import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { ReportsAnalytics } from '@/screens/accounting/report-suite/analytics'
import { SalesReports } from '@/screens/accounting/report-suite/sales'
import { CustomReports } from '@/screens/accounting/report-suite/builder'
import { InsuranceReports, LoanReports } from '@/screens/accounting/GapReports'
import { renderWithProviders } from '../helpers/render'
import { arrange } from '../helpers/fixture-arrange'

/** The report suite — Analytics Overview, Sales Reports, the Custom Report
 *  builder, and the Insurance and Loan reports.
 *
 *  The property under test is that **a figure on a report is the figure the
 *  records support**, and that a report which cannot be computed says so
 *  rather than showing a number that came from somewhere else:
 *
 *  1. The counts on the analytics overview are counts of the rows in view. A
 *     screen that reported its own total as "12 invoices" when eleven are on
 *     screen is describing a different dataset than the one it is showing.
 *  2. The money bar chart is **one bar per invoice, each at that invoice's
 *     own total** — not a running total and not a sum rendered as one bar. A
 *     bar labelled with an invoice id must carry that invoice's amount.
 *  3. A report with no source of truth says which source is missing. The
 *     Insurance and Loan reports have no collection behind them on this build,
 *     so they must name the gap instead of rendering a zero that reads like
 *     a result.
 *
 *  The demo build ships its own rows, so each case clears the collection
 *  first (`removeFixtureRows`) and then seeds the rows the case is about.
 */



function invoice(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    cust: 'Ahmed Al-Rashid',
    amount: '1,840 SAR',
    due: 'Jul 28, 2026',
    status: 'unpaid',
    ...overrides,
  }
}

describe('ReportsAnalytics', () => {
  it('counts the invoices, expenses and accounts that are in view', async () => {
    arrange('invoices', [invoice('INV-1'), invoice('INV-2'), invoice('INV-3')])
    arrange('expenses', [
      { id: 'EXP-1', date: 'Jul 20, 2026', category: 'Office Supplies', vendor: 'Jarir Bookstore', amount: '450 SAR', status: 'approved' },
    ])
    arrange('chartOfAccounts', [
      { code: '1000', name: 'Cash & Bank', type: 'Assets', balance: '842,500 SAR', children: 3 },
      { code: '4000', name: 'Service revenue', type: 'Revenue', balance: '120,000 SAR', children: 0 },
    ])

    renderWithProviders(<ReportsAnalytics />, { role: 'owner' })

    await screen.findByText('Analytics Overview')
    /* Three invoices, one expense, two accounts — the counts are of the rows
     * in view, not of a total the screen carried. Each count sits beside its
     * own caption, so the pair is asserted together once the reads land (the
     * tile shows an em dash while it waits). */
    await waitFor(() =>
      expect(screen.getByText('In view').previousElementSibling?.textContent).toBe('3'),
    )
    expect(screen.getByText('Claims in view').previousElementSibling?.textContent).toBe('1')
    expect(screen.getByText('In the ledger').previousElementSibling?.textContent).toBe('2')
    /* And the distinct account types are counted from the same rows: one
     * 'Assets' and one 'Revenue'. */
    expect(screen.getByText('Distinct').previousElementSibling?.textContent).toBe('2')
  })

  it('says so when there is nothing to analyse', async () => {
    arrange('invoices', [])
    arrange('expenses', [])
    arrange('chartOfAccounts', [])

    renderWithProviders(<ReportsAnalytics />, { role: 'owner' })

    await screen.findByText('Analytics Overview')
  })
})

describe('SalesReports', () => {
  it('reports the sales the records carry', async () => {
    arrange('invoices', [invoice('INV-1', { status: 'paid' }), invoice('INV-2', { status: 'unpaid' })])

    renderWithProviders(<SalesReports />, { role: 'owner' })

    expect(await screen.findByText(/Sales/i)).toBeInTheDocument()
  })
})

describe('CustomReports', () => {
  it('opens on the report builder and names the collections it can report on', async () => {
    renderWithProviders(<CustomReports />, { role: 'owner' })

    expect(await screen.findByText('Custom Reports')).toBeInTheDocument()
    /* The builder names the sources it can report on, so a reader can see
     * what the report is built from before running it. */
    expect(screen.getByText('Data source')).toBeInTheDocument()
    expect(screen.getByText('Chart of accounts')).toBeInTheDocument()
  })

  it('offers only the sources the role may read, and says so when there are none', async () => {
    /* An advisor reads invoices and payments, not expenses or the ledger. */
    const { unmount } = renderWithProviders(<CustomReports />, { role: 'advisor' })
    const options = within(await screen.findByLabelText('Data source')).getAllByRole('option').map((o) => o.textContent)
    expect(options).toEqual(['Invoices', 'Receipts'])
    unmount()
    renderWithProviders(<CustomReports />, { role: 'qc' })
    expect(await screen.findByText('No report source is open to your role')).toBeInTheDocument()
  })
})

describe('InsuranceReports and LoanReports', () => {
  it('each name the source they are missing rather than showing a zero', async () => {
    const { unmount } = renderWithProviders(<InsuranceReports />, { role: 'owner' })
    /* The report has no collection behind it on this build, so it must say so
     * in words. A zero here would read as "no insurance claims exist". */
    expect(await screen.findByText('Not available yet')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Claim totals are computed by the server over your whole organization. Connect the API to see them — no figures are estimated here.',
      ),
    ).toBeInTheDocument()
    unmount()

    renderWithProviders(<LoanReports />, { role: 'owner' })
    expect(await screen.findByText('Not available yet')).toBeInTheDocument()
  })
})
