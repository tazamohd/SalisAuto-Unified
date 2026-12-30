/** Add, edit and delete a technician from the Technicians page, on a real
 *  server: every one of these answered 404 while the form looked finished. */
import { axe } from './axe'
import { expect, test } from './fixtures'
import { E2E_LOGIN, signInTo } from './e2e-org'

test('an owner adds a technician, edits them and removes them', async ({ page }) => {
  test.setTimeout(120_000)
  const name = `Roster ${Date.now()}`
  await signInTo(page, E2E_LOGIN.owner, /\/dashboard/)
  await page.goto('/technician-management')
  const search = page.getByPlaceholder('Search technicians...')
  const row = page.getByRole('row', { name: new RegExp(name) })
  const dialog = page.getByRole('dialog')

  const add = async (specialty: string) => {
    await page.getByRole('button', { name: 'Add Technician' }).first().click()
    await dialog.getByLabel(/^Technician Name/).fill(name)
    await dialog.getByLabel(/^Specialization/).fill(specialty)
    await dialog.getByRole('button', { name: 'Add Technician' }).click()
  }
  await add('Tyres')
  await expect(dialog).toBeHidden()
  await page.reload()
  await search.fill(name)
  await expect(row).toContainText('Tyres')

  /* The same name again says why on the name itself. */
  await add('Body')
  await expect(dialog.getByLabel(/^Technician Name/)).toHaveAccessibleDescription(/already on the technicians list/)
  expect(await axe(page)).toEqual([])
  await page.reload()

  await search.fill(name)
  await row.getByText(name).click()
  await dialog.getByLabel(/^Specialization/).fill('')
  await dialog.getByRole('button', { name: 'Save Changes' }).click()
  await expect(dialog).toBeHidden()
  await page.reload()
  await search.fill(name)
  await expect(row).toBeVisible()
  await expect(row).not.toContainText('Tyres')

  await row.getByText(name).click()
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Delete' }).last().click()
  await expect(page.getByText('Technician deleted')).toBeVisible()
  await page.reload()
  await search.fill(name)
  await expect(page.getByText('No technicians match this search')).toBeVisible()
})
