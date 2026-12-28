/** Live lane: the second factor, both ways in (`D-TwoFactorVerification`).
 *
 *  A password sign-in that meets an enrolled authenticator is answered with a
 *  five-minute ticket and no tokens (`POST /auth/login`, `MfaChallenge`). The
 *  ticket is redeemed on `POST /auth/2fa/verify` with either an authenticator
 *  code or one of the ten single-use recovery codes the enrolment issued, and
 *  this spec walks both through the real screen against the real API.
 *
 *  What it pins, in order:
 *   - until a factor is enrolled, the password alone signs the account in;
 *   - once one is, the password opens no session: the sign-in answer carries
 *     no tokens, the browser stores nothing, the ticket is not accepted as a
 *     bearer token, and a protected route still turns the visitor away;
 *   - an authenticator code completes the sign-in, and so does a recovery code;
 *   - a recovery code that has been used is refused on a fresh sign-in attempt,
 *     while the next one still works.
 *
 *  The account is one no other spec in this lane signs in as, and the factor is
 *  removed again in `afterAll`, so a run that fails in the middle cannot leave
 *  the lane's other accounts behind a second factor. Enrolment goes through the
 *  API: the profile page's own card has its component test
 *  (`tests/two-step-sign-in.test.tsx`), and this spec is about signing in.
 *
 *  The API under test must be started with `AUTH_ENCRYPTION_KEY` set to 32
 *  bytes (64 hex characters): without it every `/auth/2fa` route answers 503
 *  and the enrolment below fails. CI's live job and the `api-e2e-local`
 *  launch entry each make a random one per run. */
import { createHmac } from 'node:crypto'
import type { APIRequestContext, Page } from '@playwright/test'
import { DEMO_PASSWORD } from '../../../packages/contract/src/demo'
import { apiToken, expect, test } from './fixtures'

const MEMBER = 'hr@salisauto.sa'
const LOGIN = '/api/v1/auth/login'
const VERIFY = '/api/v1/auth/2fa/verify'
const RECOVERY_CODE_LENGTH = 5 + 1 + 5

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const STEP_SECONDS = 30

/** RFC 6238 as the server implements it (`server/src/auth/totp.ts`): HMAC-SHA1,
 *  six digits, 30-second steps. Written out rather than imported, because
 *  nothing under `e2e/` reaches into `server/`. */
function authenticatorCode(secret: string, step: number): string {
  let bits = 0
  let value = 0
  const key: number[] = []
  for (const char of secret.toUpperCase().replace(/=+$/, '')) {
    value = (value << 5) | BASE32.indexOf(char)
    bits += 5
    if (bits >= 8) {
      key.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(step))
  const digest = createHmac('sha1', Buffer.from(key)).update(counter).digest()
  const offset = (digest[digest.length - 1] as number) & 0x0f
  const binary =
    ((digest[offset] as number) & 0x7f) << 24 |
    ((digest[offset + 1] as number) << 16) |
    ((digest[offset + 2] as number) << 8) |
    (digest[offset + 3] as number)
  return String(binary % 1_000_000).padStart(6, '0')
}

const nowStep = () => Math.floor(Date.now() / 1000 / STEP_SECONDS)

/** Playwright's `expect` has no `toBeTypeOf`; this says the same thing. */
const expectString = (value: unknown, message: string) => expect(typeof value, message).toBe('string')

let secret = ''
let recoveryCodes: string[] = []
let enrolled = false
let lastUsedStep = -1

/** The first step the server has not seen a code for. A step is spent once a
 *  code for it is accepted, so two codes inside one 30-second window need the
 *  step after it, which the server takes one step either side of now. */
function freshStep(): number {
  const step = Math.max(nowStep(), lastUsedStep + 1)
  lastUsedStep = step
  return step
}

type SignInAnswer = { accessToken?: string; refreshToken?: string; mfaRequired?: true; mfaToken?: string }

async function passwordSignIn(request: APIRequestContext): Promise<SignInAnswer> {
  const res = await request.post(LOGIN, { data: { email: MEMBER, password: DEMO_PASSWORD } })
  expect(res.status(), 'password sign-in').toBe(200)
  return (await res.json()) as SignInAnswer
}

/** The password step through the real screen, stopped where the second factor
 *  takes over. */
async function submitPassword(page: Page) {
  await page.goto('/login')
  await page.locator('#email').fill(MEMBER)
  await page.locator('#pw').fill(DEMO_PASSWORD)
  await page.getByRole('button', { name: 'Sign In', exact: true }).click()
  await expect(page).toHaveURL(/\/two-factor-verification/)
  await expect(page.getByRole('heading', { name: 'Two-Factor Verification' })).toBeVisible()
}

/** What a live sign-in leaves behind, read exactly as the lane's `signIn`
 *  fixture reads it: the refresh token, or the cookie transport's hint. */
const sessionMarker = (page: Page) =>
  page.evaluate(
    () =>
      localStorage.getItem('salis-refresh') ??
      (localStorage.getItem('salis-refresh-mode') === 'cookie' ? 'cookie' : null),
  )

async function expectSignedInToDashboard(page: Page) {
  await expect(page).toHaveURL(/\/dashboard/)
  await expect.poll(() => sessionMarker(page), { message: 'a completed sign-in stores a session' }).not.toBeNull()
}

test.describe.serial('Live API — the second factor, both ways in', () => {
  test('until a factor is enrolled, the password alone signs the account in', async ({ page, signIn, request }) => {
    await signIn(page, MEMBER)
    const before = await passwordSignIn(request)
    expectString(before.accessToken, 'with no factor enrolled, the password alone is answered with an access token')

    /* Enrolment goes through the API: a pending secret, then the first correct
     * code turns the factor on and yields the recovery codes, once. */
    const session = await apiToken(request, MEMBER)
    const authorised = { authorization: `Bearer ${session}` }
    const enrol = await request.post('/api/v1/auth/2fa/enrol', { headers: authorised })
    expect(enrol.status(), `enrol: ${await enrol.text()}`).toBe(200)
    secret = ((await enrol.json()) as { secret: string }).secret
    const confirm = await request.post('/api/v1/auth/2fa/confirm', {
      headers: authorised,
      data: { code: authenticatorCode(secret, freshStep()) },
    })
    expect(confirm.status(), `confirm: ${await confirm.text()}`).toBe(200)
    recoveryCodes = ((await confirm.json()) as { recoveryCodes: string[] }).recoveryCodes
    expect(recoveryCodes, 'ten recovery codes').toHaveLength(10)
    for (const code of recoveryCodes) {
      expect(code, 'a recovery code is xxxxx-xxxxx').toMatch(/^[a-z2-9]{5}-[a-z2-9]{5}$/)
      expect(code).toHaveLength(RECOVERY_CODE_LENGTH)
    }
    enrolled = true
  })

  test('once one is, the password opens no session', async ({ page, request }) => {
    /* On the wire: the sign-in is answered with a ticket and nothing else. */
    const answer = await passwordSignIn(request)
    expect(answer.mfaRequired, 'the sign-in is owed a second factor').toBe(true)
    expectString(answer.mfaToken, 'the ticket')
    expect(answer.accessToken, 'no access token before the second factor').toBeUndefined()
    expect(answer.refreshToken, 'no refresh token before the second factor').toBeUndefined()

    /* The ticket is not a session: it is refused as a bearer token, and a code
     * the server has not issued a step for redeems nothing. */
    const ticket = answer.mfaToken as string
    const asBearer = await request.get('/api/v1/auth/me', { headers: { authorization: `Bearer ${ticket}` } })
    expect(asBearer.status(), 'the ticket used as an access token').toBe(401)
    const wrong = await request.post(VERIFY, { data: { mfaToken: ticket, code: authenticatorCode(secret, nowStep() + 1000) } })
    expect(wrong.status(), 'a wrong authenticator code').toBe(401)
    expect(await wrong.text()).not.toContain('accessToken')

    /* In the browser: the screen asks for the code and nothing is stored, and
     * stays that way through a reload. */
    await submitPassword(page)
    expect(await sessionMarker(page)).toBeNull()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Two-Factor Verification' })).toBeVisible()
    expect(await sessionMarker(page)).toBeNull()

    /* So a protected route still turns this visitor away. */
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/\/login/)
    expect(await sessionMarker(page)).toBeNull()
  })

  test('an authenticator code completes the sign-in', async ({ page }) => {
    await submitPassword(page)
    await page.getByTestId('one-time-code').click()
    await page.keyboard.type(authenticatorCode(secret, freshStep()))
    await expectSignedInToDashboard(page)
  })

  test('a recovery code completes the sign-in', async ({ page }) => {
    await submitPassword(page)
    await page.getByRole('button', { name: 'Use a recovery code' }).click()
    await page.getByLabel('Recovery code').fill(recoveryCodes[0] as string)
    await page.getByRole('button', { name: 'Verify', exact: true }).click()
    await expectSignedInToDashboard(page)
  })

  test('a recovery code that has been used is refused on a fresh sign-in attempt', async ({ page, request }) => {
    const spent = recoveryCodes[0] as string

    /* Through the screen, on a fresh attempt: refused beside the field, and no
     * session comes of it. */
    await submitPassword(page)
    await page.getByRole('button', { name: 'Use a recovery code' }).click()
    await page.getByLabel('Recovery code').fill(spent)
    await page.getByRole('button', { name: 'Verify', exact: true }).click()
    await expect(page.getByRole('alert')).toHaveText('That code is not correct.')
    await expect(page).toHaveURL(/\/two-factor-verification/)
    expect(await sessionMarker(page)).toBeNull()

    /* On the wire too, against a ticket of its own — and it is that code alone
     * that is spent: the next one still redeems the same ticket. */
    const answer = await passwordSignIn(request)
    const refused = await request.post(VERIFY, { data: { mfaToken: answer.mfaToken, code: spent } })
    expect(refused.status(), 'a recovery code used twice').toBe(401)
    expect(await refused.text()).not.toContain('accessToken')
    const next = await request.post(VERIFY, { data: { mfaToken: answer.mfaToken, code: recoveryCodes[1] } })
    expect(next.status(), `the next recovery code: ${await next.text()}`).toBe(200)
  })

  test.afterAll(async ({ request }) => {
    /* Leaves the account as the spec found it, so nothing later in the lane
     * meets a second factor it did not enrol. Two codes are left for this. */
    if (!enrolled || recoveryCodes.length < 4) return
    const ticket = await passwordSignIn(request)
    const session = await request.post(VERIFY, { data: { mfaToken: ticket.mfaToken, code: recoveryCodes[2] } })
    expect(session.status(), 'cleanup sign-in').toBe(200)
    const { accessToken } = (await session.json()) as { accessToken: string }
    const disable = await request.post('/api/v1/auth/2fa/disable', {
      headers: { authorization: `Bearer ${accessToken}` },
      data: { code: recoveryCodes[3] },
    })
    expect(disable.status(), 'the factor is removed again').toBe(204)
    expectString((await passwordSignIn(request)).accessToken, 'the password alone signs in again')
  })
})
