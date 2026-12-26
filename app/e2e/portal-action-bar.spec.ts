import { test } from '@playwright/test'
import { gotoReady, seedRole } from './helpers'
import { expectTabsClearOfActionBar } from './portal-action-bar'

/** The technician's home, whose tabs are chosen from a longer list. The other
 *  portal screens with an action bar show it only with a server, or check
 *  themselves: `quadrants/CustomerBooking.spec.ts`, and `My Vehicles` in
 *  `live/customer-booking.spec.ts`. */
test.use({ viewport: { width: 390, height: 844 } })

test('the technician home keeps the tabs in reach under its action bar', async ({ context, page }) => {
  await seedRole(context, 'technician')
  await gotoReady(page, '/technician-portal')
  await expectTabsClearOfActionBar(page)
})
