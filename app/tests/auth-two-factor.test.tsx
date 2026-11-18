import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Navigate, Route, Routes } from 'react-router'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from './helpers/render'

/** The live half of two-factor sign-in. `POST /auth/login` answers 200 with a
 *  ticket instead of tokens for an account with a second factor; the
 *  verification screen redeems that ticket at `POST /auth/2fa/verify`; and
 *  each refusal the server has — a wrong code, an expired ticket, the
 *  throttle, an unconfigured deployment — gets its own handling.
 *
 *  `LIVE` is computed once at module load from `API_URL`, so the repository
 *  module is substituted before Login and the verification screen (and
 *  SessionProvider, through the render helper) are imported — the
 *  login-live.test.tsx pattern. */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
}))

const { Login } = await import('@/screens/auth/Login')
const { TwoFactorVerification, CreatePIN } = await import('@/screens/auth/VerificationScreens')

/** Long enough to be a ticket: the server won't parse one shorter than
 *  twenty characters, and the screen treats a shorter one as no challenge. */
const TICKET = 'mfa-ticket-0123456789abcdef'
const CHALLENGE = { mfaToken: TICKET, methods: ['totp', 'recovery_code'], email: 'owner@salisauto.sa' }

const TOKENS = {
  accessToken: 'access-token-0123456789',
  refreshToken: 'refresh-token-0123456789',
  expiresIn: 900,
  tokenType: 'Bearer',
  user: {
    id: 'u-1',
    email: 'owner@salisauto.sa',
    name: 'Owner',
    role: 'owner',
    orgId: 'org-1',
    branchId: null,
    mustChangePassword: false,
  },
}

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  // SessionProvider's mount-time renew does not fetch without a stored refresh
  // token; the sign-in and verification submits do.
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

/** Answers by path suffix; anything unlisted — the `/auth/me` and
 *  `/feature-flags` reads a freshly adopted session fires — gets an empty
 *  200, which the session provider reads as "no overrides". Factories, not
 *  instances: a `Response` body can be read once. */
function respond(map: Record<string, () => Response>) {
  fetchMock.mockImplementation((input: RequestInfo | URL) => {
    const url = String(input)
    for (const [suffix, make] of Object.entries(map)) {
      if (url.endsWith(suffix)) return Promise.resolve(make())
    }
    return Promise.resolve(new Response('{}', { status: 200 }))
  })
}

/** The verification screen with the ticket in router state, exactly as Login
 *  hands it over, beside the screens its outcomes land on. */
function mountTwoFactor(options: { language?: 'en' | 'ar' } = {}) {
  return renderWithProviders(
    <Routes>
      <Route path="/start" element={<Navigate to="/two-factor-verification" state={CHALLENGE} replace />} />
      <Route path="/login" element={<h1>Login landed</h1>} />
      <Route path="/two-factor-verification" element={<TwoFactorVerification />} />
      <Route path="/dashboard" element={<h1>Dashboard landed</h1>} />
      <Route path="/force-password-change" element={<h1>Force change landed</h1>} />
      <Route path="/account-locked" element={<h1>Account locked landed</h1>} />
    </Routes>,
    { route: '/start', language: options.language },
  )
}

const field = () => screen.getByLabelText('Verification code') as HTMLInputElement

async function typeCode(user: ReturnType<typeof userEvent.setup>, code: string) {
  await user.click(field())
  await user.keyboard(code)
}

describe('Login — an account with a second factor', () => {
  it('hands the ticket to the verification screen instead of opening a session', async () => {
    respond({
      '/auth/login': () =>
        new Response(
          JSON.stringify({ mfaRequired: true, mfaToken: TICKET, methods: ['totp', 'recovery_code'] }),
          { status: 200 },
        ),
      '/auth/2fa/verify': () => new Response(JSON.stringify(TOKENS), { status: 200 }),
    })
    const user = userEvent.setup()
    const { container } = renderWithProviders(
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/two-factor-verification" element={<TwoFactorVerification />} />
        <Route path="/dashboard" element={<h1>Dashboard landed</h1>} />
      </Routes>,
      { route: '/login' },
    )
    await user.type(screen.getByLabelText('Email'), 'owner@salisauto.sa')
    await user.type(container.querySelector('#pw') as HTMLInputElement, 'correct-horse')
    await user.click(screen.getByRole('button', { name: 'Sign In' }))

    /* The ticket answer was not adopted as tokens: the code prompt is on
     * screen, and the fetches a new session fires (/auth/me, /feature-flags)
     * have not run. */
    await screen.findByLabelText('Verification code')
    expect(fetchMock.mock.calls.some(([input]) => String(input).endsWith('/auth/me'))).toBe(false)

    /* …and the ticket, not the password, is what the verify call carries. */
    await typeCode(user, '654321')
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([input]) => String(input).endsWith('/auth/2fa/verify'))).toBe(true),
    )
    const verifyCall = fetchMock.mock.calls.find(([input]) => String(input).endsWith('/auth/2fa/verify'))!
    expect(JSON.parse(String(verifyCall[1]?.body))).toEqual({ mfaToken: TICKET, code: '654321' })
    expect(await screen.findByText('Dashboard landed')).toBeInTheDocument()
  })
})

describe('TwoFactorVerification — live', () => {
  it('redeems the ticket and lands on the role\'s destination', async () => {
    respond({ '/auth/2fa/verify': () => new Response(JSON.stringify(TOKENS), { status: 200 }) })
    const user = userEvent.setup()
    mountTwoFactor()
    await typeCode(user, '123456')
    expect(await screen.findByText('Dashboard landed')).toBeInTheDocument()
  })

  it('lands a password an administrator reset on the forced change, not a dashboard', async () => {
    respond({
      '/auth/2fa/verify': () =>
        new Response(
          JSON.stringify({ ...TOKENS, user: { ...TOKENS.user, mustChangePassword: true } }),
          { status: 200 },
        ),
    })
    const user = userEvent.setup()
    mountTwoFactor()
    await typeCode(user, '123456')
    expect(await screen.findByText('Force change landed')).toBeInTheDocument()
  })

  it('refuses a wrong code beside the field and clears it for the next attempt', async () => {
    respond({
      '/auth/2fa/verify': () =>
        new Response(
          JSON.stringify({
            error: { code: 'unauthenticated', reason: 'invalid_credentials', message: 'That code is not correct.' },
          }),
          { status: 401 },
        ),
    })
    const user = userEvent.setup()
    mountTwoFactor()
    await typeCode(user, '000000')
    expect(await screen.findByText('That code is not correct.')).toBeInTheDocument()
    expect(field()).toHaveValue('')
    expect(screen.queryByText('Dashboard landed')).not.toBeInTheDocument()
  })

  it('says the same refusal in Arabic', async () => {
    respond({
      '/auth/2fa/verify': () =>
        new Response(
          JSON.stringify({
            error: { code: 'unauthenticated', reason: 'invalid_credentials', message: 'That code is not correct.' },
          }),
          { status: 401 },
        ),
    })
    const user = userEvent.setup()
    mountTwoFactor({ language: 'ar' })
    /* The field's label has no Arabic entry and falls back to English; the
     * refusal does have one. */
    await typeCode(user, '000000')
    expect(await screen.findByText('هذا الرمز غير صحيح.')).toBeInTheDocument()
  })

  it('an expired ticket says the sign-in starts again and links back to it', async () => {
    respond({
      '/auth/2fa/verify': () =>
        new Response(
          JSON.stringify({
            error: {
              code: 'unauthenticated',
              reason: 'session_invalid',
              message: 'That sign-in has expired. Enter your password again.',
            },
          }),
          { status: 401 },
        ),
    })
    const user = userEvent.setup()
    mountTwoFactor()
    await typeCode(user, '000000')
    expect(await screen.findByText('Your session has expired. Please sign in again.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Sign In' })).toHaveAttribute('href', '/login')
    expect(screen.queryByText('Dashboard landed')).not.toBeInTheDocument()
  })

  it('the server\'s throttle lands on the lockout screen', async () => {
    respond({
      '/auth/2fa/verify': () =>
        new Response(JSON.stringify({ error: { code: 'rate_limited', message: 'Too many attempts.' } }), {
          status: 429,
          headers: { 'retry-after': '90' },
        }),
    })
    const user = userEvent.setup()
    mountTwoFactor()
    await typeCode(user, '000000')
    expect(await screen.findByText('Account locked landed')).toBeInTheDocument()
  })

  it('a deployment that cannot verify the factor says it is unavailable', async () => {
    respond({
      '/auth/2fa/verify': () =>
        new Response(
          JSON.stringify({
            error: {
              code: 'external_dependency_unavailable',
              message: 'TOTP two-factor authentication needs AUTH_ENCRYPTION_KEY. No secret was generated and nothing was verified.',
            },
          }),
          { status: 503 },
        ),
    })
    const user = userEvent.setup()
    mountTwoFactor()
    await typeCode(user, '000000')
    expect(
      await screen.findByText('Two-Factor Verification: Not available on this deployment'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Dashboard landed')).not.toBeInTheDocument()
  })

  it('opened without a sign-in in progress, says there is nothing to verify', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/two-factor-verification" element={<TwoFactorVerification />} />
        <Route path="/login" element={<h1>Login landed</h1>} />
      </Routes>,
      { route: '/two-factor-verification' },
    )
    expect(await screen.findByText('Your session has expired. Please sign in again.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Verification code')).toBeNull()
    expect(screen.getByRole('link', { name: 'Back to Sign In' })).toHaveAttribute('href', '/login')
  })
})

describe('CreatePIN', () => {
  it('does not advance on its own, and says the PIN was not saved', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <Routes>
        <Route path="/create-pin" element={<CreatePIN />} />
        <Route path="/biometric-setup" element={<h1>Biometric landed</h1>} />
      </Routes>,
      { route: '/create-pin' },
    )
    for (const digit of ['1', '2', '3', '4']) {
      await user.click(screen.getByRole('button', { name: digit }))
    }
    /* Four digits in and nothing happened on its own: no navigation, and the
     * screen says the feature is not available rather than implying the PIN
     * was set. The move on is an explicit choice. */
    expect(
      await screen.findByText('Create PIN: Not available on this deployment'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Biometric landed')).not.toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Continue' }))
    expect(await screen.findByText('Biometric landed')).toBeInTheDocument()
  })
})
