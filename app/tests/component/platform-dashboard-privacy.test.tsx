import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'

/** The remaining platform-lane screens at DATA_BACKED: the two dashboard
 *  variants the feature map names (F-001/F-003) and the privacy-requests
 *  console (F-239). Each renders from the repository collections or says,
 *  in its own words, why a build with no API shows no rows. */

describe('DashboardHome (F-001)', () => {
  it('keeps the smoke contract: the Dashboard heading and its two live sections', async () => {
    const { DashboardHome } = await import('@/screens/dashboard/DashboardHome')
    renderWithProviders(<DashboardHome />, { role: 'owner' })

    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Recent Jobs' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Upcoming Appointments' })).toBeInTheDocument()
  })
})

describe('DashboardMain (F-003)', () => {
  it('renders the analytics view: revenue trend and the jobs-by-status breakdown', async () => {
    const { DashboardMain } = await import('@/screens/dashboard/DashboardMain')
    renderWithProviders(<DashboardMain />, { role: 'owner' })

    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Revenue Trend' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Jobs by Status' })).toBeInTheDocument()
  })
})

describe('PrivacyRequests (F-239)', () => {
  it('on a build with no API, shows the privacy console and its honest no-server note', async () => {
    const { PrivacyRequests } = await import('@/screens/compliance/PrivacyRequests')
    renderWithProviders(<PrivacyRequests />, { role: 'owner' })

    expect(screen.getByRole('heading', { level: 1, name: 'Privacy Requests' })).toBeInTheDocument()
    expect(
      screen.getByText('Consent on record, and what data subjects have asked for'),
    ).toBeInTheDocument()
    // pdpl/requests is live-only: the totals note names the endpoint rather than counting fixture rows.
    expect(screen.getByText(/pdpl\/requests/)).toBeInTheDocument()
  })
})
