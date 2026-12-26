/** BOARD-043 — a workshop writes an inspection template and walks it.
 *
 *  The point of the "Photo required" switch is that it is held to, so this
 *  spec sets it on the template, starts a checklist from that template, and
 *  proves the checklist stays open until the photo is stored, first in the
 *  screen and then in the server's own answer.
 */
import { apiToken, expect, OWNER, test, uniq } from './fixtures'

const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

test('a required photo on a template holds its checklist open until the photo is stored', async ({ page, request, signIn }, testInfo) => {
  test.setTimeout(60_000)
  const name = `Brake check ${uniq(testInfo)}`
  await signIn(page)
  await page.goto('/vehicle-checklist')

  /* ── The template: two points in a section, then a type and a photo. */
  await page.getByRole('button', { name: 'New Template' }).click()
  const create = page.getByRole('dialog', { name: 'New Template' })
  await create.getByRole('textbox', { name: 'Name', exact: true }).fill(name)
  await create.getByRole('textbox', { name: 'Section name', exact: true }).fill('Brakes')
  await create.getByRole('textbox', { name: 'Points, one per line' }).fill('Front pads\nFluid level')
  await create.getByRole('button', { name: 'Save' }).click()
  await expect(create).toBeHidden()

  await page.getByRole('radio', { name: new RegExp(name) }).click()
  await page.getByRole('button', { name: 'Edit item: Front pads' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit item' })
  await edit.getByRole('combobox', { name: 'Answer type' }).selectOption('mm')
  await edit.getByRole('button', { name: 'Apply' }).click()
  await page.getByRole('switch', { name: 'Photo required: Front pads' }).click()
  await page.getByRole('button', { name: 'Save template' }).click()
  await expect(page.getByText('Template saved · applies to new checklists only')).toBeVisible()

  await page.reload()
  await page.getByRole('radio', { name: new RegExp(name) }).click()
  await expect(page.getByRole('switch', { name: 'Photo required: Front pads' })).toBeChecked()
  await expect(page.getByRole('list', { name: 'Brakes' })).toContainText('Measurement in mm')

  /* ── The checklist. */
  await page.getByRole('button', { name: 'Start Checklist' }).click()
  const start = page.getByRole('dialog', { name: 'Start Checklist' })
  await start.getByRole('combobox', { name: 'Template' }).selectOption({ label: name })
  await start.getByRole('combobox', { name: 'Vehicle' }).selectOption({ index: 1 })
  await start.getByRole('button', { name: 'Start', exact: true }).click()

  const walk = page.getByRole('dialog', { name: 'Walk Checklist' })
  await walk.getByRole('combobox', { name: 'Result: Front pads' }).selectOption('attention')
  await walk.getByRole('textbox', { name: 'Measurement in mm: Front pads' }).fill('3.5')
  await walk.getByRole('combobox', { name: 'Result: Fluid level' }).selectOption('pass')
  await expect(walk.getByText('Still needed: Photo')).toBeVisible()
  await expect(walk.getByRole('button', { name: 'Complete' })).toBeDisabled()

  /* The server holds it open too, not only the button. */
  const headers = { authorization: `Bearer ${await apiToken(request, OWNER)}` }
  const read = async () => {
    const res = await request.get('/api/v1/vehicle-checklists?pageSize=100', { headers })
    expect(res.status()).toBe(200)
    const { rows } = (await res.json()) as { rows: Record<string, unknown>[] }
    return rows.find((row) => row.templateName === name)!
  }
  const id = (await read())._id as string
  const refused = await request.post(`/api/v1/vehicle-checklists/${id}/answers`, {
    headers,
    data: {
      answers: [
        { key: 'front-pads', result: 'attention', hundredths: 350 },
        { key: 'fluid-level', result: 'pass' },
      ],
      complete: true,
    },
  })
  expect(refused.status()).toBe(422)

  const upload = page.waitForResponse((res) => res.url().includes('/photos?item=') && res.request().method() === 'POST')
  await walk.locator('input[type="file"]').first().setInputFiles({ name: 'pads.png', mimeType: 'image/png', buffer: PHOTO })
  expect((await upload).status()).toBe(201)
  await expect
    .poll(() => walk.locator('img').first().evaluate((img) => (img as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)

  await walk.getByRole('button', { name: 'Complete' }).click()
  await expect(walk).toBeHidden()

  expect(await read()).toMatchObject({
    status: 'completed',
    passCount: 1,
    attentionCount: 1,
    answers: [
      { key: 'front-pads', result: 'attention', hundredths: 350 },
      { key: 'fluid-level', result: 'pass' },
    ],
  })
})
