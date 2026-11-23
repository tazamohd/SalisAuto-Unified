import { describe, expect, it } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { InsuranceClaims } from '@/screens/insurance/InsuranceClaims'

/** The insurance workspace on the fixture build.
 *
 *  Every financial-product accessor is null or empty here — a claim total or a
 *  loan-outstanding figure is a server computation, and the lifecycle is a
 *  server transition. So each tab is a headed `NotAvailable` region that says
 *  so in plain words — naming no internal collection — and stops. The proof this file carries: no fabricated claim, policy or
 *  contract row, and no reachable action that could report a fake success. This
 *  runs against the real fixture repository (`isLive` is false), so nothing is
 *  mocked.
 */

const { InsuranceClaims } = await import('@/screens/insurance/InsuranceClaims')

function expectNotAvailable(title: string, collection: string) {
  const region = screen.getByRole('group', { name: `${title} · Not available yet` })
  expect(within(region).getByRole('heading', { level: 2, name: title })).toBeInTheDocument()
  expect(within(region).getByText(/which this build is not connected to\.$/)).toBeInTheDocument()
  expect(screen.queryByText(collection)).not.toBeInTheDocument()
  expect(screen.queryByText(/\bAPI\b/)).not.toBeInTheDocument()
}

describe('the fixture build is honest about the missing API', () => {
  it('says the claims are not available instead of inventing a claim', () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    expectNotAvailable('Claims', 'insuranceClaims')
    // No fake claim number, and no way to file one against nothing.
    expect(screen.queryByText(/CLM-/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'New claim' })).not.toBeInTheDocument()
  })

  it('says the policies are not available on the Policies tab', () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('radio', { name: 'Policies' }))
    expectNotAvailable('Policies', 'insurancePolicies')
  })

  it('says the loans are not available on the Loans tab', () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('radio', { name: 'Loans' }))
    expectNotAvailable('Loans', 'loanContracts')
  })

  it('says the incidents, providers and repair cases are not available on their tabs', () => {
    renderScreen(InsuranceClaims, { role: 'accountant' })
    fireEvent.click(screen.getByRole('radio', { name: 'Incidents' }))
    expectNotAvailable('Incidents', 'insuranceIncidents')
    fireEvent.click(screen.getByRole('radio', { name: 'Providers' }))
    expectNotAvailable('Providers', 'insuranceProviders')
    fireEvent.click(screen.getByRole('radio', { name: 'Repair authorization' }))
    expectNotAvailable('Repair authorization', 'repairCases')
  })

  it('draws the Claims board chrome: breadcrumb, title and the settlements shortcut', () => {
    // The screen is ported from project/workshop-flow/Claims.dc.html, so it no
    // longer carries the feature-map "no pixel design" provenance note.
    renderScreen(InsuranceClaims, { role: 'accountant' })
    const crumbs = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(crumbs).toHaveTextContent('Dashboard')
    expect(screen.getByRole('heading', { level: 1, name: 'Insurance claims' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Insurer settlements' })).toHaveAttribute('href', '/claims/settlements')
    expect(
      screen.queryByText(
        'This screen has a feature-map spec but no pixel design, so its layout follows the design system rather than a prototype.',
      ),
    ).not.toBeInTheDocument()
  })
})
