/** Live lane: a branch the owner adds through the product is a branch the
 *  server kept.
 *
 *  The screen's own tests prove the button and the request; this proves the
 *  round trip — the form, the API, and the row still there after a reload,
 *  which is the only proof that the branch was *created* rather than drawn.
 *
 *  The name is unique per attempt (timestamp + retry index), because the
 *  database outlives the test: a retry that reused a name would find the
 *  first attempt's branch and pass without creating anything.
 */
import { expect, test, uniq } from './fixtures'

test.describe('Live API — branch creation', () => {
  test('the owner adds a branch, and it is still there after a reload', async ({ page, signIn }, testInfo) => {
    await signIn(page)
    const name = `E2E Branch ${uniq(testInfo)}`

    await page.goto('/branches')
    await page.getByRole('button', { name: 'Add Branch' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel(/Branch Name/).fill(name)
    await dialog.getByLabel(/City/).fill('Jubail')
    /* The form carries a visually hidden submit control for Enter-in-a-field,
     * and both answer to the same name; the footer button is the one a
     * reader clicks, and it is the last of the two. */
    await dialog.getByRole('button', { name: 'Create Branch' }).last().click()

    /* The branch's card heading, not any text: the "Branch created" toast
     * repeats the name as its description, so a bare `getByText(name)`
     * matches two elements while the toast is up and fails strict mode. */
    const card = page.getByRole('heading', { name, exact: true })
    await expect(card).toBeVisible()
    /* And after a reload — a branch that only the client knew about would
     * be gone. */
    await page.reload()
    await expect(card).toBeVisible()
  })
})
