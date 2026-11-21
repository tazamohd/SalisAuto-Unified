import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { SupplierPortalOrders } from '@/screens/portals/SupplierPortalOrders'
import { forEachLanguage, headingText } from '../_helpers/renderScreen'

/** Orders — the supplier's order list, read from `GET /portal/supplier/overview`.
 *
 *  That endpoint is narrowed to the signed-in supplier on the server and has
 *  no fixture, so a build with no API says it reads live data only and names
 *  the endpoint, rather than drawing an order from a fixture. The live path
 *  (orders, empty lists, an unlinked login) is covered by
 *  `tests/component/portal-self-service.test.tsx`. */

describe('SupplierPortalOrders', () => {
  it('renders its heading and the live-only notice, in English and Arabic', async () => {
    await forEachLanguage(
      SupplierPortalOrders,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        expect(headingText(), label).toContain(t('Orders'))

        /* No API: the screen says so and names what it would read. */
        expect(await screen.findByText(t('This portal reads live records only')), label).toBeInTheDocument()
        expect(screen.getByText('portal/supplier/overview'), label).toBeInTheDocument()

        /* Nothing invented in the meantime, and no error state. */
        expect(screen.queryByRole('table'), label).toBeNull()
        expect(screen.queryByTestId('state-error-retry'), label).toBeNull()
      },
      { role: 'supplier' },
    )
  })
})
