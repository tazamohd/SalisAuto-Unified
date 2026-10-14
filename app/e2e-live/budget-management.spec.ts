import { expect, test } from '@playwright/test'
import { LIVE_API, apiGet, apiToken, signInLive } from './helpers'

/** Budget Management against the real API and database (BLK-013 wave 2, pack
 *  AA). The screen writes, so this proves the writes land — read back straight
 *  from the API, not from what the screen chose to render:
 *
 *   1. the accountant records a draft through the form and submits it;
 *   2. the same accountant is not offered an approval of their own budget
 *      (segregation of duties — the server would refuse it too);
 *   3. the owner approves it, and the server stamps who and when. */

interface BudgetRow {
  id: string
  code: string
  accountCode: string
  amountHalalas: number
  status: string
  submittedBy: string | null
  submittedAt: string | null
  approvedBy: string | null
  approvedAt: string | null
}

const NOTE = `e2e budget ${Date.now()}`

/** The assertions read English labels. The shared storage state pins English
 *  for one origin only, and this run's port is configurable, so the language is
 *  set on every page this spec opens instead. */
const english = () => localStorage.setItem('salis-lang', 'en')

test('an accountant records and submits a budget, and the owner approves it', async ({ page, browser }) => {
  await page.addInitScript(english)
  await signInLive(page, 'finance@salisauto.sa')
  await page.goto('/budget-management')
  await expect(page.getByRole('heading', { name: 'Budget Management' })).toBeVisible()

  await page.getByRole('button', { name: 'New Budget' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('#budget-account').selectOption('6000')
  await dialog.locator('#budget-start').fill('2031-01-01')
  await dialog.locator('#budget-end').fill('2031-12-31')
  await dialog.locator('#budget-amount').fill('1500')
  await dialog.locator('#budget-notes').fill(NOTE)
  await dialog.getByRole('button', { name: 'Save draft' }).click()
  await expect(dialog).toBeHidden()

  /* What the database now holds. */
  const accountant = await apiToken(page, 'finance@salisauto.sa')
  const listed = await apiGet<{ rows: (BudgetRow & { notes: string | null })[] }>(page, accountant, '/budgets')
  const created = listed.rows.find((b) => b.notes === NOTE)
  expect(created, 'the draft reached the database').toBeTruthy()
  expect(created).toMatchObject({ status: 'draft', accountCode: '6000', amountHalalas: 150_000, submittedAt: null })

  const row = page.getByRole('row').filter({ hasText: created!.code })
  await row.getByRole('button', { name: 'Submit' }).click()
  await expect(row.getByRole('button', { name: 'Approve' })).toBeDisabled()

  const submitted = (await apiGet<{ rows: BudgetRow[] }>(page, accountant, '/budgets')).rows.find((b) => b.id === created!.id)
  expect(submitted?.status).toBe('submitted')
  expect(submitted?.submittedAt).toBeTruthy()

  /* A different person approves it. */
  const ownerContext = await browser.newContext({ storageState: './e2e/default-storage-state.json' })
  const ownerPage = await ownerContext.newPage()
  await ownerPage.addInitScript(english)
  await signInLive(ownerPage, 'owner@salisauto.sa')
  await ownerPage.goto('/budget-management')
  const ownerRow = ownerPage.getByRole('row').filter({ hasText: created!.code })
  await ownerRow.getByRole('button', { name: 'Approve' }).click()
  await expect(ownerRow.getByText('Approved')).toBeVisible()

  const owner = await apiToken(ownerPage, 'owner@salisauto.sa')
  const approved = (await apiGet<{ rows: BudgetRow[] }>(ownerPage, owner, '/budgets')).rows.find((b) => b.id === created!.id)
  expect(approved?.status).toBe('approved')
  expect(approved?.approvedAt).toBeTruthy()
  expect(approved?.approvedBy).toBeTruthy()
  expect(approved?.approvedBy).not.toBe(approved?.submittedBy)
  await ownerContext.close()
})

test('a technician cannot open Budget Management and the API refuses the read', async ({ page }) => {
  await page.addInitScript(english)
  await signInLive(page, 'tech@salisauto.sa')
  const token = await apiToken(page, 'tech@salisauto.sa')
  const res = await page.request.get(`${LIVE_API}/budgets`, {
    headers: { authorization: `Bearer ${token}` },
  })
  expect(res.status()).toBe(403)
  await page.goto('/budget-management')
  await expect(page.getByRole('button', { name: 'New Budget' })).toHaveCount(0)
})
