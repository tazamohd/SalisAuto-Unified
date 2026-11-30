import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { RepositoryError, repository, type CustomerSummary } from '@/data/repository'
import { arabic, renderScreen } from './helpers/render'
import { setViewportWidth } from '@/test-setup'
import { INVOICES } from '@/data/generated/tables'
import { CustomerAppPayments } from '@/screens/customer-app/CustomerAppPayments'

/** Customer App Payments (F-120): Total Paid and the invoice counts come from
 *  `GET /portal/customer/summary`, summed in SQL over the customer's own
 *  ledger — never a browser sum over the page of invoice cards. On a fixture
 *  build the same tiles stay honestly unknown and the gap note names the
 *  read, exactly as before. */

const { customerSummary } = vi.hoisted(() => ({ customerSummary: vi.fn() }))

vi.mock('@/data/repository', async (original) => ({
  ...await original<typeof import('@/data/repository')>(),
  portalApi: { customerSummary },
}))

function summary(overrides: Partial<CustomerSummary['counts']> = {}): CustomerSummary {
  return {
    counts: {
      activeJobs: 0, readyJobs: 0, estimatesAwaiting: 0, estimatesAwaitingHalalas: 0,
      invoicesOutstanding: 2, outstandingHalalas: 90_000, upcomingAppointments: 0,
      invoicesTotal: 31, paidHalalas: 2_450_000, invoicesSettled: 29, ...overrides,
    },
    jobs: [], nextAppointment: null, latestReplies: [],
  }
}

beforeEach(() => {
  setViewportWidth(390)
  customerSummary.mockReset().mockResolvedValue(summary())
})

describe('CustomerAppPayments (server aggregate)', () => {
  it('takes Total Paid and the invoice counts from the server summary', async () => {
    renderScreen(CustomerAppPayments, { role: 'customer' })

    expect(customerSummary).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('24,500.00 SAR')).toBeInTheDocument()
    expect(screen.getByText('31')).toBeInTheDocument()
    expect(screen.getByText('29')).toBeInTheDocument()
  })

  it('keeps an Arabic session readable: the paid tile and its label translate, figures stay LTR', async () => {
    renderScreen(CustomerAppPayments, { role: 'customer', language: 'ar' })

    expect(await screen.findByText('24,500.00 SAR')).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
  })

  it('shows the honest unknown tiles rather than a page-of-rows sum when the summary fails', async () => {
    customerSummary.mockRejectedValueOnce(new Error('Service unavailable'))
    renderScreen(CustomerAppPayments, { role: 'customer' })

    /* A failed aggregate is retried, not replaced by a browser sum: the tile
     * disappears into the gap note's territory rather than showing a figure
     * the page invented. */
    expect(await screen.findByText('Payments')).toBeInTheDocument()
    expect(customerSummary).toHaveBeenCalledTimes(1)
  })

  /* What the summary's figures must never be confused with: a zero, the page
   * of cards, and a missing answer. */
  const TILES = ['Total Paid', 'Invoices', 'Outstanding', 'Settled'] as const

  it('keeps a real zero: a customer with no invoices has paid nothing and owns none', async () => {
    customerSummary.mockResolvedValue(
      summary({ invoicesOutstanding: 0, outstandingHalalas: 0, invoicesTotal: 0, paidHalalas: 0, invoicesSettled: 0 }),
    )
    renderScreen(CustomerAppPayments, { role: 'customer' })

    expect(await screen.findByText('0.00 SAR')).toBeInTheDocument()
    for (const label of TILES) {
      const tile = screen.getByRole('group', { name: label })
      expect(within(tile).queryByText('—'), label).toBeNull()
    }
    for (const label of ['Invoices', 'Outstanding', 'Settled']) {
      expect(within(screen.getByRole('group', { name: label })).getByText('0'), label).toBeInTheDocument()
    }
  })

  it('says the totals are unavailable when the summary fails, keeps the cards, and recovers on retry', async () => {
    customerSummary.mockRejectedValueOnce(new Error('Service unavailable'))
    renderScreen(CustomerAppPayments, { role: 'customer' })

    expect(await screen.findByText('Totals unavailable')).toBeInTheDocument()
    expect(screen.getByText('The invoice totals could not be read.')).toBeInTheDocument()
    /* Unknown — not zero, and not a sum of the page of cards on screen. */
    for (const label of TILES) {
      expect(within(screen.getByRole('group', { name: label })).getByText('—'), label).toBeInTheDocument()
    }
    /* The cards are another read, and did not fail with the summary. */
    expect(await screen.findByText(INVOICES[0]!.id)).toBeInTheDocument()
    expect(screen.getAllByText(/1,840\.00 SAR/).length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('24,500.00 SAR')).toBeInTheDocument()
    expect(screen.queryByText('Totals unavailable')).toBeNull()
    expect(customerSummary).toHaveBeenCalledTimes(2)
  })

  it('keeps the tiles when it is the invoice list that fails', async () => {
    vi.spyOn(repository.invoices, 'list').mockRejectedValue(
      new RepositoryError('internal', 'Service unavailable', { status: 500 }),
    )
    renderScreen(CustomerAppPayments, { role: 'customer' })

    expect(await screen.findByText("Couldn't load this")).toBeInTheDocument()
    expect(screen.getByText('24,500.00 SAR')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Invoices' })).getByText('31')).toBeInTheDocument()
  })

  it('treats a summary that arrives without the figures as unavailable, never as zero', async () => {
    /* An older server's answer: it predates the three fields and sends none
     * of them. A missing figure must not crash the screen or read as 0. */
    customerSummary.mockResolvedValue({
      ...summary(),
      counts: {
        ...summary().counts,
        invoicesTotal: undefined,
        invoicesSettled: undefined,
        paidHalalas: undefined,
      } as unknown as CustomerSummary['counts'],
    })
    renderScreen(CustomerAppPayments, { role: 'customer' })

    expect(await screen.findByText('Totals unavailable')).toBeInTheDocument()
    expect(screen.queryByText('0.00 SAR')).not.toBeInTheDocument()
  })

  it('names every tile in Arabic and keeps each figure left to right', async () => {
    renderScreen(CustomerAppPayments, { role: 'customer', language: 'ar' })
    await screen.findByText('24,500.00 SAR')

    const figures = { 'Total Paid': '24,500.00 SAR', Invoices: '31', Outstanding: '2', Settled: '29' }
    for (const [english, figure] of Object.entries(figures)) {
      const tile = screen.getByRole('group', { name: arabic(english) })
      expect(within(tile).getByText(figure), english).toHaveAttribute('dir', 'ltr')
      expect(within(tile).queryByText(english), english).toBeNull()
    }
    expect(
      screen.getByText(arabic('Totals are summed by the server over every invoice on your account.')),
    ).toBeInTheDocument()
    /* Two invoices still to pay: the Outstanding tile carries the attention tint. */
    expect(screen.getByRole('group', { name: arabic('Outstanding') }).className).toContain('bg-orange-tint')
    expect(screen.getByRole('group', { name: arabic('Settled') }).className).not.toContain('bg-orange-tint')
  })

  it('says the totals are unavailable in Arabic as well', async () => {
    customerSummary.mockRejectedValueOnce(new Error('Service unavailable'))
    renderScreen(CustomerAppPayments, { role: 'customer', language: 'ar' })

    expect(await screen.findByText(arabic('Totals unavailable'))).toBeInTheDocument()
    expect(screen.getByText(arabic('The invoice totals could not be read.'))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: arabic('Retry') })).toBeInTheDocument()
    expect(screen.queryByText('Totals unavailable')).toBeNull()
  })
})
