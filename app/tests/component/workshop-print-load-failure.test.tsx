import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { JobCardPrint } from '@/screens/workshop/JobCardPrint'
import { EstimatePrint } from '@/screens/workshop/EstimatePrint'
import { InvoicePrint } from '@/screens/workshop/InvoicePrint'
import { repository, RepositoryError } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** The printed job card, quotation and tax invoice tell a failed read apart
 *  from a missing record.
 *
 *  Each print screen used to fall through to "not found" whenever its read
 *  came back empty-handed, a network failure included, which sent the advisor
 *  looking for a card that exists. A card or invoice whose lines failed to load
 *  printed without them: paper the customer signs, understating the bill. A
 *  failed read is now an error with a retry, and `not_found` stays "not found",
 *  never an error that would confirm the record exists. */

const offline = () => new RepositoryError('network', 'The network request failed.', { status: 0 })

afterEach(() => vi.restoreAllMocks())

describe('print screens on a failed read', () => {
  it('shows a retryable error, not "not found", when the job card read fails', async () => {
    vi.spyOn(repository.jobs, 'get').mockRejectedValue(offline())

    renderWithProviders(<JobCardPrint />, { route: '/print/job-card?id=JC-FAIL-01' })

    expect(await screen.findByTestId('state-error')).toBeTruthy()
    expect(screen.getByTestId('state-error-retry')).toBeTruthy()
    expect(screen.queryByText('Job card not found')).toBeNull()
  })

  it('shows a retryable error when the estimate read fails', async () => {
    vi.spyOn(repository.estimates, 'get').mockRejectedValue(offline())

    renderWithProviders(<EstimatePrint />, { route: '/print/estimate?id=EST-FAIL-01' })

    expect(await screen.findByTestId('state-error')).toBeTruthy()
    expect(screen.queryByText('Estimate not found')).toBeNull()
  })

  it('shows a retryable error when the invoice read fails', async () => {
    vi.spyOn(repository.invoices, 'get').mockRejectedValue(offline())

    renderWithProviders(<InvoicePrint />, { route: '/print/invoice?id=INV-FAIL-01' })

    expect(await screen.findByTestId('state-error')).toBeTruthy()
    expect(screen.queryByText('Invoice not found')).toBeNull()
  })

  it('still says "not found" for an invoice the server says is not there', async () => {
    vi.spyOn(repository.invoices, 'get').mockRejectedValue(
      new RepositoryError('not_found', 'Not found.', { status: 404 }),
    )

    renderWithProviders(<InvoicePrint />, { route: '/print/invoice?id=INV-GONE-01' })

    expect(await screen.findByText('Invoice not found')).toBeTruthy()
    expect(screen.queryByTestId('state-error')).toBeNull()
  })
})
