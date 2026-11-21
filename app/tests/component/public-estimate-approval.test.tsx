import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { EstimateApproval } from '@/screens/public/EstimateApproval'
import { renderWithProviders } from '../helpers/render'

/** The customer-approval page, reached from the one-time link in an SMS.
 *
 *  Its whole contract is that the token in the query string is the only
 *  credential, so the states worth pinning are the ones where there isn't a
 *  usable one. Both are rendered honestly rather than as an empty estimate:
 *
 *  1. No `VITE_API_URL` — `publicEstimateApi` is null, because only the server
 *     can say whether a token is valid, expired, used, or bound to a stale
 *     revision. A fixture that answered "approved" would be the fake
 *     completion the repository seam exists to refuse.
 *  2. No `?token=` — somebody opened the bare route. The page says so and tells
 *     them where the real link is, instead of showing a spinner forever.
 *
 *  The happy path is not mocked here on purpose: it needs a real link, a real
 *  OTP and a real signature, and it is covered end to end against a live
 *  PostgreSQL in `server/tests/customer-approval-flow.test.ts`.
 */
describe('EstimateApproval — the states without a usable token', () => {
  it('says customer approval is not connected when no API is configured', () => {
    /* The suite runs with no VITE_API_URL, so `publicEstimateApi` is null and
     * this is the branch the page takes. */
    renderWithProviders(<EstimateApproval />, { route: '/estimate-approval' })

    expect(screen.getByText('Customer approval not connected')).toBeInTheDocument()
    expect(
      screen.getByText("Approving an estimate needs the workshop's server, which this build is not connected to."),
    ).toBeInTheDocument()
    /* Never a priced estimate behind the notice. */
    expect(screen.queryByText(/Verify and sign/)).not.toBeInTheDocument()
  })

  it('renders without crashing on the bare route, whatever the seam', () => {
    renderWithProviders(<EstimateApproval />, { route: '/estimate-approval' })

    /* Whichever of the two absent states applies, the page must render one of
     * them and must not present an approvable estimate. Asserting the union
     * keeps this test honest if the seam is ever configured in the suite. */
    const connected = screen.queryByText('Customer approval not connected')
    const noLink = screen.queryByText('No approval link')
    expect(connected ?? noLink).toBeTruthy()
  })
})
