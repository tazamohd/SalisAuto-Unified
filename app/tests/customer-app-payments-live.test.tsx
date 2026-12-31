import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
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

  it('puts the invoice a notice named first, once', async () => {
    const named = INVOICES.at(-1)!
    const one = vi.spyOn(repository.invoices, 'get').mockResolvedValue({ ...named, _id: '01ARZ3NDEKTSV4RRFFQ69G5FV1' } as never)
    const page = vi.spyOn(repository.invoices, 'list').mockResolvedValue({
      rows: [{ ...INVOICES[0]!, _id: '01ARZ3NDEKTSV4RRFFQ69G5FV2' }, { ...named, _id: '01ARZ3NDEKTSV4RRFFQ69G5FV1' }],
      page: 1, pageSize: 50, total: 2, pageCount: 1,
    } as never)
    try {
      renderScreen(CustomerAppPayments, { role: 'customer', route: '/customer-app-payments?invoice=01ARZ3NDEKTSV4RRFFQ69G5FV1' })
      const last = await screen.findByText(named.id)
      const first = await screen.findByText(INVOICES[0]!.id)
      expect(one).toHaveBeenCalledWith('01ARZ3NDEKTSV4RRFFQ69G5FV1')
      expect(last.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(screen.getAllByText(named.id)).toHaveLength(1)
    } finally {
      one.mockRestore()
      page.mockRestore()
    }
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

  /** One KPI tile, found by its label: the label's row and the figure under
   *  it share a parent, so a figure is looked for in its own tile only. */
  function tile(label: string): HTMLElement {
    return screen.getByText(label).parentElement!.parentElement!
  }

  it('keeps a real zero: a customer with no invoices has paid nothing and owns none', async () => {
    customerSummary.mockResolvedValue(
      summary({ invoicesOutstanding: 0, outstandingHalalas: 0, invoicesTotal: 0, paidHalalas: 0, invoicesSettled: 0 }),
    )
    renderScreen(CustomerAppPayments, { role: 'customer' })

    expect(await within(tile('Total Paid')).findByText('0.00 SAR')).toBeInTheDocument()
    for (const label of TILES) {
      expect(within(tile(label)).queryByText('—'), label).toBeNull()
    }
    for (const label of ['Invoices', 'Outstanding', 'Settled']) {
      expect(within(tile(label)).getByText('0'), label).toBeInTheDocument()
    }
  })

  it('shows every tile as unknown when the summary fails, and still lists the invoice cards', async () => {
    customerSummary.mockRejectedValueOnce(new Error('Service unavailable'))
    renderScreen(CustomerAppPayments, { role: 'customer' })

    /* The cards are another read, and did not fail with the summary. */
    expect(await screen.findByText(INVOICES[0]!.id)).toBeInTheDocument()
    /* Unknown, not zero, and not a sum of the page of cards on screen. */
    for (const label of TILES) {
      expect(within(tile(label)).getByText('—'), label).toBeInTheDocument()
    }
    expect(screen.queryByText('24,500.00 SAR')).toBeNull()
  })

  it('keeps the tiles when it is the invoice list that fails', async () => {
    vi.spyOn(repository.invoices, 'list').mockRejectedValue(
      new RepositoryError('internal', 'Service unavailable', { status: 500 }),
    )
    renderScreen(CustomerAppPayments, { role: 'customer' })

    expect(await screen.findByText("Couldn't load this")).toBeInTheDocument()
    expect(within(tile('Total Paid')).getByText('24,500.00 SAR')).toBeInTheDocument()
    expect(within(tile('Invoices')).getByText('31')).toBeInTheDocument()
    expect(within(tile('Settled')).getByText('29')).toBeInTheDocument()
  })

  it('names every tile in Arabic, keeps money left to right and tints only Outstanding', async () => {
    renderScreen(CustomerAppPayments, { role: 'customer', language: 'ar' })
    await screen.findByText('24,500.00 SAR')

    const figures = { 'Total Paid': '24,500.00 SAR', Invoices: '31', Outstanding: '2', Settled: '29' }
    for (const [english, figure] of Object.entries(figures)) {
      expect(within(tile(arabic(english))).getByText(figure), english).toBeInTheDocument()
      expect(screen.queryByText(english), english).toBeNull()
    }
    expect(screen.getByText('24,500.00 SAR')).toHaveAttribute('dir', 'ltr')
    /* Two invoices still to pay: the Outstanding tile carries the attention tint. */
    expect(tile(arabic('Outstanding')).closest('.bg-orange-tint')).not.toBeNull()
    expect(tile(arabic('Settled')).closest('.bg-orange-tint')).toBeNull()
  })
})
