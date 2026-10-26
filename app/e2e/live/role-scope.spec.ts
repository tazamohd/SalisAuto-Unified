/** Live lane: the role a person signs in with is the role the screens and the
 *  API enforce.
 *
 *  Every other live spec signs in as the owner. That proves persistence with
 *  the widest role the product has and nothing about the boundary: a fixture
 *  that seeded `salis-role` in localStorage would pass a role test without a
 *  server at all, and the live fixtures deliberately do NOT seed it. Here the
 *  role comes from the server's session, so the accountant's refusal is a fact
 *  about the API's answer, not about a value the browser chose.
 *
 *  Two assertions, because either one alone is weaker than it looks:
 *
 *    - the screen: an accountant is sent to /unauthorized, while the owner
 *      reaches the same route — a redirect for everyone would pass the first
 *      half and fail the second;
 *    - the API: the accountant's token is refused 403 on a module their role
 *      does not hold, while the owner's token reads the same collection — a
 *      route that 403s for everyone would pass the first half and fail this.
 *
 *  These are required assertions in `app/scripts/lib/journey-evidence.mjs`
 *  (lane `live-e2e`, kind `role`), so a report that stopped running them cannot
 *  be filed as evidence.
 */
import { expect, test, apiToken } from './fixtures'

const ACCOUNTANT = 'finance@salisauto.sa'

test.describe('Live API — role scope', () => {
  test('an accountant is refused a screen outside their role', async ({ page, signIn }) => {
    await signIn(page, ACCOUNTANT)
    await page.goto('/settings')
    await expect(page).toHaveURL(/\/unauthorized/)
  })

  test('the owner reaches the same screen', async ({ page, signIn }) => {
    await signIn(page)
    await page.goto('/settings')
    await expect(page).not.toHaveURL(/\/unauthorized/)
    await expect(page.getByRole('main')).toBeVisible()
  })

  test('the API refuses a role that does not hold the module', async ({ request }) => {
    const owner = await apiToken(request)
    const accountant = await apiToken(request, ACCOUNTANT)

    const ownerRead = await request.get('/api/v1/appointments', {
      headers: { authorization: `Bearer ${owner}` },
    })
    expect(ownerRead.status(), 'the owner holds appointments:view').toBe(200)

    const refusedRead = await request.get('/api/v1/appointments', {
      headers: { authorization: `Bearer ${accountant}` },
    })
    expect(refusedRead.status(), 'the accountant does not hold appointments:view').toBe(403)

    const refusedWrite = await request.post('/api/v1/appointments', {
      headers: { authorization: `Bearer ${accountant}` },
      data: {},
    })
    expect(refusedWrite.status(), 'the accountant cannot create an appointment').toBe(403)
  })
})
