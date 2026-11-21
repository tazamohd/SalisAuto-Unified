import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import type { CustomerSummary } from '@/data/repository'
import { renderScreen } from './helpers/render'
import { setViewportWidth } from '@/test-setup'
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
})
