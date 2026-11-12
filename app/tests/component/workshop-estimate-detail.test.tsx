import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { EstimateDetail } from '@/screens/workshop/EstimateDetail'
import { renderWithProviders } from '../helpers/render'

/** The estimate detail renders the shared `DetailPage` frame over a real
 *  estimate. It shows the server total (never a client-side sum), fetches line
 *  items from the sub-resource endpoint, and offers approve/reject only to a
 *  role the server would accept. */
describe('EstimateDetail', () => {
  it('renders the estimate header and the server total', async () => {
    renderWithProviders(<EstimateDetail />, { role: 'owner', route: '/estimate-detail?id=EST-0231' })
    expect(await screen.findByRole('heading', { name: 'EST-0231' })).toBeInTheDocument()
    expect(screen.getAllByText(/Ahmed Al-Rashid/).length).toBeGreaterThan(0)
    // The total is the server figure, formatted not computed.
    expect(screen.getAllByText(/1,250(\.\d\d)?\s*SAR/).length).toBeGreaterThan(0)
  })

  it('offers approval to a role with estimates:a and the ceiling', async () => {
    // EST-0230 is a *sent* estimate — a quote that was put forward, which is
    // the only state a decision may be made on (SAL-11).
    renderWithProviders(<EstimateDetail />, { role: 'owner', route: '/estimate-detail?id=EST-0230' })
    await screen.findByRole('heading', { name: 'EST-0230' })
    expect(screen.getByRole('button', { name: /Approve/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Decline/ })).toBeInTheDocument()
  })

  it('offers a draft no decision at all', async () => {
    // EST-0231 is a draft: the customer has been asked to agree to nothing, so
    // there is nothing to approve or decline — and the API refuses both.
    renderWithProviders(<EstimateDetail />, { role: 'owner', route: '/estimate-detail?id=EST-0231' })
    await screen.findByRole('heading', { name: 'EST-0231' })
    expect(screen.queryByRole('button', { name: /Approve/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Decline/ })).toBeNull()
  })

  it('withholds approval from a role without estimates:a', async () => {
    // advisor has estimates:v/c/e but not `a`.
    renderWithProviders(<EstimateDetail />, { role: 'advisor', route: '/estimate-detail?id=EST-0230' })
    await screen.findByRole('heading', { name: 'EST-0230' })
    expect(screen.queryByRole('button', { name: /Approve/ })).toBeNull()
  })

  it('shows the honest line-items gap rather than fabricated lines', async () => {
    renderWithProviders(<EstimateDetail />, { role: 'owner', route: '/estimate-detail?id=EST-0231' })
    await screen.findByRole('heading', { name: 'EST-0231' })
    // The fixture build cannot serve /estimates/:id/lines.
    expect(await screen.findByText(/No line items to show/)).toBeInTheDocument()
  })

  it('shows a not-found state for an unknown estimate', async () => {
    renderWithProviders(<EstimateDetail />, { role: 'owner', route: '/estimate-detail?id=EST-9999' })
    expect(await screen.findByText(/Estimate not found/)).toBeInTheDocument()
  })

  it('marks an already-decided estimate read-only', async () => {
    // EST-0229 is approved in the seed.
    renderWithProviders(<EstimateDetail />, { role: 'owner', route: '/estimate-detail?id=EST-0229' })
    await screen.findByRole('heading', { name: 'EST-0229' })
    expect(screen.queryByRole('button', { name: /^Approve$/ })).toBeNull()
  })
})
