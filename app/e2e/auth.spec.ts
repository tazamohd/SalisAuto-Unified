import { test, expect } from '@playwright/test'
import { gotoReady, bodyText } from './helpers'

test.describe('Login flow', () => {
  test('login page renders the credentials form and nothing that fills it', async ({ page }) => {
    await gotoReady(page, '/login')
    await expect(page.getByRole('heading', { name: 'Sign In' })).toBeVisible()
    await expect(page.locator('#email')).toBeVisible()
    await expect(page.locator('#pw')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible()
    const text = await bodyText(page)
    /* The demo role picker and its shared password are gone: an account comes
     * from registration, and credentials are typed. */
    expect(text).not.toContain('Quick access — pick a role')
    expect(await page.locator('#pw').inputValue()).toBe('')
  })

  /* The three specs that clicked a role card to fill credentials and land on a
   * dashboard went with that picker. Signing in needs a real server now, so
   * that journey belongs to the live run (playwright.live.config.ts,
   * e2e/live/) rather than to this fixture build. */

  test('submitting empty form shows error toast', async ({ page }) => {
    await gotoReady(page, '/login')
    await page.getByRole('button', { name: 'Sign In' }).click()
    const text = await bodyText(page)
    expect(text).toContain('Please fill in all fields')
  })

  test('unauthenticated user is redirected to login from guarded routes', async ({ page }) => {
    await page.goto('/dashboard', { waitUntil: 'networkidle' })
    await page.waitForURL('**/login', { timeout: 5000 })
    expect(page.url()).toContain('/login')
  })

  test('forgot password link navigates to reset screen', async ({ page }) => {
    await gotoReady(page, '/login')
    await page.getByRole('link', { name: /Forgot password/ }).click()
    await page.waitForURL('**/forgot-password', { timeout: 5000 })
    // Auto-retrying assertion: after a click the SPA can briefly keep showing
    // the old screen once the URL has already changed, so a one-shot bodyText
    // grab here raced the render (seen on mobile).
    await expect(page.locator('body')).toContainText('Reset Password', { timeout: 15000 })
  })

  test('register link navigates to registration screen', async ({ page }) => {
    await gotoReady(page, '/login')
    // The login screen's link copy is "Create account" (bilingual pair), not
    // "Register" — the old name stopped matching when the copy changed.
    await page.getByRole('link', { name: /Create account/i }).click()
    await page.waitForURL('**/register', { timeout: 5000 })
    await expect(page.locator('body')).toContainText('Create Account', { timeout: 15000 })
    await expect(page.locator('body')).toContainText('Already have an account?')
  })
})

test.describe('Auth status screens', () => {
  test('unauthorized page shows 403', async ({ page }) => {
    await gotoReady(page, '/unauthorized')
    const text = await bodyText(page)
    expect(text).toContain('403')
  })

  test('error404 page renders', async ({ page }) => {
    await gotoReady(page, '/error404')
    const text = await bodyText(page)
    expect(text).toContain("doesn't exist or has been moved")
  })

  test('maintenance page renders', async ({ page }) => {
    await gotoReady(page, '/maintenance')
    const text = await bodyText(page)
    expect(text).toContain('System Under Maintenance')
  })
})

test.describe('Auth onboarding screens', () => {
  test('splash screen renders', async ({ page }) => {
    await gotoReady(page, '/splash')
    await expect(page.locator('body')).not.toBeEmpty()
  })

  test('welcome screen renders', async ({ page }) => {
    await gotoReady(page, '/welcome')
    const text = await bodyText(page)
    expect(text).toContain('Welcome to SALIS AUTO')
  })

  test('language selection renders', async ({ page }) => {
    await gotoReady(page, '/language-selection')
    const text = await bodyText(page)
    expect(text).toContain('Choose your language')
  })

  test('OTP verification screen renders', async ({ page }) => {
    await gotoReady(page, '/otpverification')
    const text = await bodyText(page)
    expect(text).toContain('OTP Verification')
  })
})
