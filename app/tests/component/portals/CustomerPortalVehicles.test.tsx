import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { CustomerPortalVehicles } from '@/screens/portals/CustomerPortalVehicles'
import { forEachLanguage, headingText } from '../_helpers/renderScreen'

/** My Vehicles — the customer's own cars, read through `useCollection('vehicles')`.
 *  The fixture build answers that read with the registry's own rows, so the
 *  list renders a real car rather than an empty state: the plate and the make
 *  below both come from `VEHICLES[0]`.
 *
 *  Asserted in both directions: the page heading, the first row's plate and
 *  make, and that no load failure is showing. */

describe('CustomerPortalVehicles', () => {
  it('renders the heading and the customer’s own car, in English and Arabic', async () => {
    await forEachLanguage(
      CustomerPortalVehicles,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        /* The screen's own collection: the plate stays a Latin island in
         * Arabic, while the make goes through `t()`. */
        expect(await screen.findByText('RUH 4821'), label).toBeInTheDocument()
        expect(screen.getByText(t('Toyota Camry 2022')), label).toBeInTheDocument()

        expect(headingText(), label).toContain(t('My Vehicles'))

        /* Rows arrived, so neither the empty state nor the error state shows. */
        expect(screen.queryByText(t('No vehicles on file')), label).toBeNull()
        expect(screen.queryByTestId('state-error-retry'), label).toBeNull()
      },
      { role: 'customer' },
    )
  })
})
