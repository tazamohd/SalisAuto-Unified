/** Live lane: the CRM calendar opens on today and holds every task (LIVE-D09).
 *
 *  The list route sends 25 rows unless asked for more, oldest first, so a new
 *  task in a workshop with a longer list used to be missing from the calendar.
 *  This adds more than a page of tasks, then one through the screen, and reads
 *  it back after a reload and from a fresh session. */
import { apiToken, expect, freshEnglishPage, OWNER, test, uniq } from './fixtures'

/** Today on the workshop's clock, as the screen reads it. */
const riyadh = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Riyadh', ...options }).format(new Date())

test('LIVE-D09-crm-calendar-opens-on-today-with-every-task', async ({ page, signIn, request, browser, baseURL }, testInfo) => {
  test.setTimeout(90_000)
  const stamp = uniq(testInfo)
  const token = await apiToken(request, OWNER)
  for (let n = 0; n < 26; n += 1) {
    const res = await request.post('/api/v1/crm/tasks', {
      headers: { authorization: `Bearer ${token}` },
      data: { title: `Old task ${n} ${stamp}`, dueDate: '2025-01-15', priority: 'low', status: 'todo', type: 'call' },
    })
    expect(res.status(), await res.text()).toBe(201)
  }

  const month = riyadh({ month: 'long', year: 'numeric' })
  const today = `${riyadh({ day: 'numeric' })} ${month}`
  const title = `Due today ${stamp}`

  await signIn(page)
  await page.goto('/crmcalendar')
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { name: month, exact: true })).toBeVisible()
  const cell = main.locator('[aria-current="date"]')
  await expect(cell).toHaveAttribute('aria-label', new RegExp(`^${today},`))

  /* The new task is offered today's date without being told it. */
  await main.getByRole('button', { name: 'New Task' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/Task Title/).fill(title)
  await dialog.getByRole('button', { name: 'Create Task' }).click()
  await expect(dialog).toBeHidden()

  await page.reload()
  await cell.click()
  await expect(main.getByRole('listitem').filter({ hasText: title })).toBeVisible()

  /* Away and back. */
  await main.getByRole('button', { name: 'Previous month' }).click()
  await expect(main.getByRole('heading', { name: month, exact: true })).toHaveCount(0)
  await main.getByRole('button', { name: 'Today' }).click()
  await expect(main.getByRole('heading', { name: month, exact: true })).toBeVisible()

  const fresh = await freshEnglishPage(browser, baseURL!)
  try {
    await signIn(fresh.page)
    await fresh.page.goto('/crmcalendar')
    await expect(fresh.page.getByRole('listitem').filter({ hasText: title })).toBeVisible()
  } finally {
    await fresh.context.close()
  }
})
