/** Live lane: signing in with a mobile number and a texted code (BOARD-001, BOARD-002).
 *
 *  A new workshop owner registers with a phone, then signs in with it through
 *  the form: the number, a wrong code, and the right one. The wrong code has to
 *  be refused under the field with no session opened, and the code already sent
 *  has to stand. The code is read from the API's log, where the development
 *  transport writes it; nothing about delivery is claimed. */
import { apiLogOffset, expect, otpCodeSince, test, uniq, uniquePhone } from './fixtures'

test('BOARD-002-phone-sign-in-refuses-a-wrong-code-and-opens-a-session-on-the-right-one', async ({ page, request }, testInfo) => {
  const stamp = uniq(testInfo)
  const phone = uniquePhone(stamp)
  const name = `Phone Owner ${stamp}`
  const registered = await request.post('/api/v1/auth/register', {
    data: {
      name,
      email: `phone-owner-${stamp}@example.com`,
      password: `Phone-${stamp}-Aa`,
      phone,
      organizationName: `Phone Workshop ${stamp}`,
    },
  })
  expect(registered.status(), await registered.text()).toBe(201)

  await page.goto('/login')
  await page.getByRole('tab', { name: 'Mobile number' }).click()
  await expect(page.getByRole('link', { name: 'Create account' })).toBeVisible()
  await page.getByRole('textbox', { name: 'Mobile number' }).fill(phone)
  await expect(page.getByText('The number looks right.')).toBeVisible()
  const offset = apiLogOffset()
  await page.getByRole('button', { name: 'Send code' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'OTP Verification' })).toBeVisible()
  const field = page.getByRole('textbox', { name: 'One-time code' })
  await expect(field).toBeFocused()
  await expect(page.getByTestId('resend-countdown')).toHaveText(/^0[01]:\d\d$/)
  const code = await otpCodeSince(offset)

  await field.fill(code === '000000' ? '111111' : '000000')
  await page.getByRole('button', { name: 'Verify and sign in' }).click()
  await expect(page.locator('#otp-message')).toHaveText('That phone number or code is not correct.')
  await expect(field).toHaveValue('')
  await expect(field).toBeFocused()
  expect(await page.evaluate(() => localStorage.getItem('salis-refresh') ?? localStorage.getItem('salis-refresh-mode'))).toBeNull()

  await field.fill(code)
  await page.getByRole('button', { name: 'Verify and sign in' }).click()
  await expect(page).not.toHaveURL(/\/login/)
  await page.reload()
  await expect(page).not.toHaveURL(/\/login/)
  await expect(page.getByRole('main')).toBeVisible()
})
