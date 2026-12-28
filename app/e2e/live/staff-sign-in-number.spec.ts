/** Live lane: a member of staff adds their own sign-in number and uses it.
 *
 *  An invited account starts with no number, so the phone tab cannot open it.
 *  The holder adds one on the profile page: their password, then the code sent
 *  to that number. A wrong code saves nothing. They sign out, and the same
 *  number with a fresh code opens the same account.
 *
 *  Codes are read from the API's log, where the development transport writes
 *  them; nothing about delivery is claimed. */
import { readFileSync } from 'node:fs'
import { apiLogOffset, apiLogPath, apiToken, expect, otpCodeSince, test, uniq, uniquePhone } from './fixtures'

test('staff-sign-in-number-added-on-the-profile-opens-the-same-account-by-texted-code', async ({ page, request }, testInfo) => {
  test.setTimeout(180_000)
  const stamp = uniq(testInfo)
  const phone = uniquePhone(stamp)
  const email = `live-sign-in-number-${stamp}@example.sa`
  const password = `Number-${stamp}-Aa`

  /* ---- The owner invites an advisor, who sets a password. */
  const invitedAt = readFileSync(apiLogPath()).length
  const issued = await request.post('/api/v1/admin/staff', {
    headers: { authorization: `Bearer ${await apiToken(request)}` },
    data: { name: `Number Advisor ${stamp}`, email, role: 'advisor', mode: 'invite' },
  })
  expect(issued.status(), await issued.text()).toBe(201)
  let invite: string | undefined
  await expect
    .poll(() => {
      const written = readFileSync(apiLogPath()).subarray(invitedAt).toString('utf8')
      invite = [...written.matchAll(/code ([0-9A-Z]{26}\.\d{6}) for invite:(\S+) was written/g)]
        .filter((match) => match[2] === email)
        .at(-1)?.[1]
      return invite
    })
    .toBeDefined()
  const accepted = await request.post(`/api/v1/auth/invite/${encodeURIComponent(invite as string)}/accept`, {
    data: { password },
  })
  expect(accepted.status(), await accepted.text()).toBe(200)

  await page.goto('/login')
  await page.locator('#email').fill(email)
  await page.locator('#pw').fill(password)
  await page.getByRole('button', { name: 'Sign In', exact: true }).click()
  await expect(page).not.toHaveURL(/\/login/)

  /* ---- The number: password, code, and only then saved. */
  await page.goto('/profile')
  const card = page.getByRole('region', { name: 'Sign-in number' })
  await expect(card.getByText('No sign-in number yet.')).toBeVisible()
  await card.getByRole('button', { name: 'Add a number' }).click()
  await card.getByLabel('Your password now').fill(password)
  await card.getByLabel('New mobile number').fill(phone)
  const savingAt = apiLogOffset()
  await card.getByRole('button', { name: 'Send code' }).click()
  const field = card.getByLabel('One-time code')
  await expect(field).toBeVisible()
  const code = await otpCodeSince(savingAt)

  await field.fill(code === '000000' ? '111111' : '000000')
  await card.getByRole('button', { name: 'Confirm and save the number' }).click()
  await expect(card.getByRole('alert')).toHaveText('That code is not correct. The number was not saved.')
  await expect(card.getByText('No sign-in number yet.')).toBeVisible()

  await field.fill(code)
  await card.getByRole('button', { name: 'Confirm and save the number' }).click()
  await expect(card.getByText('Your sign-in number was saved.')).toBeVisible()
  await expect(card.getByText('No sign-in number yet.')).toHaveCount(0)

  /* ---- Out, and back in with the number. */
  await page.getByRole('link', { name: 'Logout' }).click()
  await page.getByRole('main').getByRole('button', { name: 'Logout' }).click()
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('salis-refresh') ?? localStorage.getItem('salis-refresh-mode')))
    .toBeNull()
  await page.goto('/login')
  await page.getByRole('tab', { name: 'Mobile number' }).click()
  await page.getByRole('textbox', { name: 'Mobile number' }).fill(phone)
  const signingInAt = apiLogOffset()
  /* One number is sent one code a minute, and the code that saved it was the
   * last. Until that minute is over the server refuses another. */
  const codeField = page.getByRole('textbox', { name: 'One-time code' })
  await expect(async () => {
    await page.getByRole('button', { name: 'Send code' }).click()
    await expect(codeField).toBeVisible({ timeout: 3_000 })
  }).toPass({ intervals: [10_000], timeout: 90_000 })
  await codeField.fill(await otpCodeSince(signingInAt))
  const opened = page.waitForResponse((response) => response.url().includes('/auth/verify-otp'))
  await page.getByRole('button', { name: 'Verify and sign in' }).click()
  const session = await opened
  expect(session.status()).toBe(200)
  expect(((await session.json()) as { user: { email: string } }).user.email).toBe(email)
  await expect(page).not.toHaveURL(/\/login/)
  await expect(page.getByRole('main')).toBeVisible()
})
