import { expect, test } from '@playwright/test'
import { LIVE_API, apiGet, apiToken, signInLive } from './helpers'

/** Templates, Document Management and Data Import / Export against the real
 *  API and database (BLK-013 wave 2, pack AH). Each writes; each result is
 *  read back from the API rather than from what the screen rendered. */

const STAMP = Date.now()

interface TemplateRow {
  _id: string
  name: string
  status: string
  activatedAt: string | null
  placeholders: string[]
}

test('the owner writes a template, is stopped on an unknown placeholder, and activates it', async ({ page }) => {
  const name = `e2e invoice sms ${STAMP}`
  await signInLive(page, 'owner@salisauto.sa')
  await page.goto('/templates')
  await expect(page.getByRole('heading', { name: 'Templates' })).toBeVisible()

  await page.getByRole('button', { name: /New template/ }).click()
  await page.getByLabel('Template name').fill(name)
  await page.getByLabel('Template text').fill('Hello {{customer.salary}}')
  await expect(page.getByText(/Not allowed for this purpose/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save draft' })).toBeDisabled()

  await page.getByLabel('Template text').fill('Hello {{customer.name}}, invoice {{invoice.number}} is ready.')
  await page.getByRole('button', { name: 'Save draft' }).click()
  await expect(page.getByText('Template saved as a draft')).toBeVisible()

  const token = await apiToken(page, 'owner@salisauto.sa')
  const created = (await apiGet<{ rows: TemplateRow[] }>(page, token, '/templates?pageSize=200')).rows.find((r) => r.name === name)
  expect(created).toMatchObject({ status: 'draft', activatedAt: null, placeholders: ['customer.name', 'invoice.number'] })

  const card = page.locator('[data-template]').filter({ hasText: name })
  await card.getByRole('button', { name: 'Activate' }).click()
  await expect(card.getByRole('button', { name: 'Back to draft' })).toBeVisible()
  const active = (await apiGet<{ rows: TemplateRow[] }>(page, token, '/templates?pageSize=200')).rows.find((r) => r.name === name)
  expect(active?.status).toBe('active')
  expect(active?.activatedAt).toBeTruthy()
})

test('the owner uploads a document and it is stored with its hash; the bytes come back', async ({ page }) => {
  const title = `e2e licence ${STAMP}`
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n')
  await signInLive(page, 'owner@salisauto.sa')
  await page.goto('/document-management')
  await expect(page.getByRole('heading', { name: 'Documents' })).toBeVisible()

  await page.getByLabel('Document file').setInputFiles({ name: 'licence.pdf', mimeType: 'application/pdf', buffer: pdf })
  await page.getByLabel('Title').fill(title)
  await page.getByLabel('Category').first().selectOption('licence')
  await page.getByRole('button', { name: 'Upload', exact: true }).click()
  await expect(page.locator('[data-document]').filter({ hasText: title })).toBeVisible()

  const token = await apiToken(page, 'owner@salisauto.sa')
  const listed = await apiGet<{ rows: { title: string; category: string; sizeBytes: number; url: string }[] }>(page, token, '/documents?pageSize=200')
  const row = listed.rows.find((d) => d.title === title)
  expect(row).toMatchObject({ category: 'licence', sizeBytes: pdf.byteLength })
  const file = await page.request.get(`${LIVE_API}/${row!.url}`, { headers: { authorization: `Bearer ${token}` } })
  expect(file.status()).toBe(200)
  expect(Buffer.from(await file.body()).equals(pdf)).toBe(true)
})

test('the owner imports customers from CSV after a clean dry run', async ({ page }) => {
  const a = `E2E Import A ${STAMP}`
  const b = `E2E Import B ${STAMP}`
  const tail = String(STAMP).slice(-6)
  const csv = `name,phone,email,type\n${a},+966 58 1${tail},,individual\n${b},+966 58 2${tail},,fleet\n`
  await signInLive(page, 'owner@salisauto.sa')
  await page.goto('/data-import-export')
  await expect(page.getByRole('heading', { name: 'Data Import / Export' })).toBeVisible()

  /* A bad row first: reported by line, nothing importable. */
  await page.getByLabel('CSV contents').fill(`name,phone\n${a},not-a-phone\n`)
  await page.getByRole('button', { name: 'Check file' }).click()
  await expect(page.locator('[data-import-report]')).toContainText('2')
  await expect(page.getByRole('button', { name: 'Import customers' })).toBeDisabled()

  await page.getByLabel('CSV contents').fill(csv)
  await page.getByRole('button', { name: 'Check file' }).click()
  await expect(page.getByText('No problems found. Importing writes every row or none.')).toBeVisible()
  await page.getByRole('button', { name: 'Import customers' }).click()
  await expect(page.getByText(/Imported customers:/)).toContainText('2')

  const token = await apiToken(page, 'owner@salisauto.sa')
  const found = await apiGet<{ rows: { name: string }[] }>(page, token, `/customers?q=${encodeURIComponent(`E2E Import`)}&pageSize=200`)
  expect(found.rows.map((r) => r.name)).toEqual(expect.arrayContaining([a, b]))
})
