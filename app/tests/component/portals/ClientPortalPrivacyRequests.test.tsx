import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { ClientPortalPrivacyRequests } from '@/screens/portals/client/ClientPortalPrivacyRequests'
import { forEachLanguage, headingText } from '../_helpers/renderScreen'

/** Privacy Requests — the customer's PDPL access / correction / erasure
 *  requests, read and written through `customerPrivacyRequestsApi`.
 *
 *  That API is the HTTP client or nothing, and the fixture build has no API, so
 *  the screen deliberately refuses to invent a request list: it names the
 *  endpoint its records would come from instead. That live-only region is the
 *  content asserted here, as the instructions allow for a collection with no
 *  fixture rows by design. */

describe('ClientPortalPrivacyRequests', () => {
  it('renders the heading and names the endpoint its records come from, in English and Arabic', async () => {
    await forEachLanguage(
      ClientPortalPrivacyRequests,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        expect(headingText(), label).toContain(t('Privacy Requests'))

        /* The region that stands in for the records, and the endpoint it names
         * — a Latin island in both directions. */
        expect(
          await screen.findByText(t('This portal reads live records only')),
          label,
        ).toBeInTheDocument()
        expect(screen.getByText('customer-app/privacy-requests'), label).toBeInTheDocument()

        /* Nothing was invented and nothing failed: no request list, no retry. */
        expect(screen.queryByText(t('Your requests')), label).toBeNull()
        expect(screen.queryByTestId('state-error-retry'), label).toBeNull()
      },
      { role: 'customer' },
    )
  })
})
