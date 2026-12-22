import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { DEMO_PASSWORD } from '@contract'
import { useSession } from '@/providers/SessionProvider'
import { renderWithProviders } from './helpers/render'

/** S0-T11, live half. With an API configured the shared demo password must
 *  never reach the page — not in the notice, not via a role card, not
 *  pre-filled — in either language, and not after a failed sign-in either.
 *
 *  `LIVE` is computed once at module load from `API_URL`, so the repository
 *  module is substituted before Login (and SessionProvider, through the render
 *  helper) is imported — the tests/public-contact-live.test.tsx pattern. */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
}))

const { Login } = await import('@/screens/auth/Login')

let fetchMock: ReturnType<typeof vi.fn>

beforeEach(() => {
  // SessionProvider's mount-time renew does not fetch without a stored refresh
  // token, but the sign-in submit does.
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Login — live API never exposes the demo password', () => {
  for (const language of ['en', 'ar'] as const) {
    it(`renders no demo password, role cards or demo badge (${language})`, () => {
      const { container } = renderWithProviders(<Login />, { route: '/login', language })
      expect(document.body.textContent).not.toContain(DEMO_PASSWORD)
      expect(screen.queryByText('Quick access — pick a role')).toBeNull()
      expect(container.querySelectorAll('[aria-pressed]').length).toBe(0)
      expect(screen.queryByTestId('demo-environment-badge')).toBeNull()
      expect((container.querySelector('#pw') as HTMLInputElement).value).toBe('')
    })
  }

  it('a failed sign-in goes to the API and still shows no demo password or demo hint', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: { code: 'unauthenticated', message: 'Invalid credentials.' } }), {
        status: 401,
      }),
    )
    const user = userEvent.setup()
    const { container } = renderWithProviders(<Login />, { route: '/login' })
    await user.type(screen.getByLabelText('Email'), 'someone@example.sa')
    await user.type(container.querySelector('#pw') as HTMLInputElement, 'not-the-password')
    await user.click(screen.getByRole('button', { name: 'Sign In' }))

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith('https://api.test/auth/login', expect.anything()),
    )
    expect(await screen.findByText('That email or password is not correct.')).toBeInTheDocument()
    expect(screen.queryByText('Invalid credentials.')).toBeNull()
    expect(document.body.textContent).not.toContain(DEMO_PASSWORD)
    expect(screen.queryByText('Pick a demo role to fill valid credentials.')).toBeNull()
  })
})

describe('Login — a refused sign-in is said in the reader’s language', () => {
  async function refuse(body: unknown, status: number, language: 'en' | 'ar' = 'en') {
    fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }))
    const user = userEvent.setup()
    const { container } = renderWithProviders(<Login />, { route: '/login', language })
    await user.type(container.querySelector('#email') as HTMLInputElement, 'someone@example.sa')
    await user.type(container.querySelector('#pw') as HTMLInputElement, 'not-the-password')
    await user.click(container.querySelector('button[type="submit"]') as HTMLButtonElement)
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
  }

  it('says a lockout from its code, not the server’s sentence', async () => {
    await refuse({ error: { code: 'rate_limited', message: 'Too many failed sign-in attempts. Try again in 840s.' } }, 429)
    expect(await screen.findByText('Too many attempts. Wait a minute and try again.')).toBeInTheDocument()
    expect(screen.queryByText(/840s/)).toBeNull()
  })

  it('keeps the allowlist refusal apart from a wrong password', async () => {
    const refusal = 'This organization only allows administrator sign-ins from its own networks. This address is not one of them.'
    await refuse({ error: { code: 'unauthenticated', message: refusal } }, 401)
    expect(await screen.findByText(refusal)).toBeInTheDocument()
    expect(screen.queryByText('That email or password is not correct.')).toBeNull()
  })

  it('says a wrong password in Arabic', async () => {
    await refuse({ error: { code: 'unauthenticated', message: 'Invalid credentials.' } }, 401, 'ar')
    expect(await screen.findByText('البريد الإلكتروني أو كلمة المرور غير صحيحة.')).toBeInTheDocument()
    expect(screen.queryByText('Invalid credentials.')).toBeNull()
  })
})

describe('Login — server lockout navigation', () => {
  it('opens the real lockout countdown and posts the normalized email', async () => {
    const { AccountLocked } = await import('@/screens/auth/StatusScreens')
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: 'rate_limited', message: 'Too many failed sign-in attempts. Try again in 840s.' },
        }),
        { status: 429, headers: { 'retry-after': '840' } },
      ),
    )
    const user = userEvent.setup()
    renderWithProviders(
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/account-locked" element={<AccountLocked />} />
      </Routes>,
      { route: '/login' },
    )

    await user.type(screen.getByLabelText('Email'), 'OWNER@EXAMPLE.SA')
    await user.type(document.querySelector('#pw') as HTMLInputElement, 'not-the-password')
    await user.click(screen.getByRole('button', { name: 'Sign In' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Account Locked' })).toBeInTheDocument()
    expect(screen.getByTestId('lockout-countdown')).toHaveTextContent('14:00')
    expect(screen.queryByText('Too many attempts. Wait a minute and try again.')).toBeNull()
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit
    expect(JSON.parse(request.body as string)).toEqual({
      email: 'owner@example.sa',
      password: 'not-the-password',
    })
  })
})

/** Stands where the code screen is routed and shows what reached it: the
 *  ticket in router state, and whether the password step left a session. */
function CodeScreenProbe() {
  const location = useLocation()
  const session = useSession()
  const state = location.state as { mfaToken?: string } | null
  return (
    <>
      <output data-testid="ticket">{state?.mfaToken}</output>
      <output data-testid="session">{session.status}</output>
    </>
  )
}

describe('Login — a successful sign-in', () => {
  /* The token pair the server issues on a good password. */
  const tokens = {
    accessToken: 'access-token',
    refreshToken: 'refresh-token',
    expiresIn: 900,
    user: {
      id: 'user-1',
      email: 'owner@example.sa',
      name: 'Workshop Owner',
      role: 'owner',
      orgId: 'org-1',
      branchId: null,
    },
  }

  async function signIn(routerState?: unknown) {
    /* A fresh Response per call: the sign-in opens a session, and the session
     * then reads `/me` for the account's grants. One shared Response would
     * have its body read twice. */
    fetchMock.mockImplementation(async (url: string) =>
      String(url).endsWith('/auth/login')
        ? new Response(JSON.stringify(tokens), { status: 200 })
        : new Response('{}', { status: 200 })
    )
    const user = userEvent.setup()
    renderWithProviders(
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<h1>Dashboard landed</h1>} />
        <Route path="/job-cards" element={<h1>Job cards landed</h1>} />
      </Routes>,
      { route: '/login', routerState },
    )
    await user.type(screen.getByLabelText('Email'), 'owner@example.sa')
    await user.type(document.querySelector('#pw') as HTMLInputElement, 'the-password')
    await user.click(screen.getByRole('button', { name: 'Sign In' }))
  }

  it('opens the session and lands on the protected route the role belongs to', async () => {
    await signIn()
    expect(await screen.findByText('Dashboard landed')).toBeInTheDocument()
  })

  it('returns the reader to the page they were on when the session ended', async () => {
    /* This is the state RequireAccess carries: the protected page the reader
     * was on when the session lapsed. */
    await signIn({ from: '/job-cards' })
    expect(await screen.findByText('Job cards landed')).toBeInTheDocument()
  })

  it('refuses a return destination that is not a route inside the application', async () => {
    /* A return destination arrives in router state, and router state can be
     * written by a deep link. Anything that leaves the application — a
     * protocol-relative path, an absolute URL — is ignored, and the reader
     * lands on their own home screen instead. */
    await signIn({ from: '//evil.example/steal' })
    expect(await screen.findByText('Dashboard landed')).toBeInTheDocument()
    expect(screen.queryByText(/evil/)).not.toBeInTheDocument()
  })

  it('refuses a return destination that names a scheme', async () => {
    await signIn({ from: 'https://evil.example/steal' })
    expect(await screen.findByText('Dashboard landed')).toBeInTheDocument()
    expect(screen.queryByText(/evil/)).not.toBeInTheDocument()
  })
})

describe('Login — an enrolled second factor', () => {
  it('hands the ticket to the code screen and opens no session itself', async () => {
    /* Any call this test does not answer itself — the `/auth/me` a wrongly
     * adopted session would make — gets a body instead of a throw, so a
     * regression fails on the assertions below rather than on a stray reject. */
    fetchMock.mockResolvedValue(new Response('{}', { status: 200 }))
    const ticket = 'ticket-handed-over-by-the-password-step'
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ mfaRequired: true, mfaToken: ticket, methods: ['totp', 'recovery_code'] }), {
        status: 200,
      }),
    )
    const user = userEvent.setup()
    renderWithProviders(
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/two-factor-verification" element={<CodeScreenProbe />} />
        <Route path="/dashboard" element={<h1>Dashboard landed</h1>} />
      </Routes>,
      { route: '/login' },
    )
    await user.type(screen.getByLabelText('Email'), 'owner@example.sa')
    await user.type(document.querySelector('#pw') as HTMLInputElement, 'the-password')
    await user.click(screen.getByRole('button', { name: 'Sign In' }))

    expect(await screen.findByTestId('ticket')).toHaveTextContent(ticket)
    /* The password was right, but the sign-in is not finished: nothing was
     * adopted, so the reader is still anonymous and lands on no dashboard. */
    await waitFor(() => expect(screen.getByTestId('session')).toHaveTextContent('anonymous'))
    expect(screen.queryByText('Dashboard landed')).toBeNull()
    expect(window.localStorage.getItem('salis-refresh')).toBeNull()
    expect(window.localStorage.getItem('salis-refresh-mode')).toBeNull()
    const request = fetchMock.mock.calls[0]?.[1] as RequestInit
    expect(JSON.parse(request.body as string)).toEqual({ email: 'owner@example.sa', password: 'the-password' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('Login — Remember me', () => {
  /* 6.3.1 (PR #562): the flag rides the login request and the server decides
   *  the session's life from it. An unticked box sends nothing, so the
   *  sign-in gets the deployment's ordinary session; a ticked one sends
   *  `rememberMe: true` and gets the longer-lived one. The client never
   *  decides the length itself. */
  const tokens = {
    accessToken: 'access-token',
    refreshToken: 'refresh-token',
    expiresIn: 900,
    user: {
      id: 'user-1',
      email: 'owner@example.sa',
      name: 'Workshop Owner',
      role: 'owner',
      orgId: 'org-1',
      branchId: null,
    },
  }

  async function signIn(tick: boolean) {
    fetchMock.mockImplementation(async (url: string) =>
      String(url).endsWith('/auth/login')
        ? new Response(JSON.stringify(tokens), { status: 200 })
        : new Response('{}', { status: 200 }),
    )
    const user = userEvent.setup()
    renderWithProviders(
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<h1>Dashboard landed</h1>} />
      </Routes>,
      { route: '/login' },
    )
    await user.type(screen.getByLabelText('Email'), 'owner@example.sa')
    await user.type(document.querySelector('#pw') as HTMLInputElement, 'the-password')
    if (tick) await user.click(screen.getByRole('checkbox', { name: 'Remember me' }))
    await user.click(screen.getByRole('button', { name: 'Sign In' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    const call = fetchMock.mock.calls.find((entry) => String(entry[0]).endsWith('/auth/login'))
    const request = call?.[1] as RequestInit
    return JSON.parse(request.body as string) as Record<string, unknown>
  }

  it('leaves the session length to the server when the box is unticked', async () => {
    const body = await signIn(false)
    expect(body.rememberMe).toBeUndefined()
    expect(body).toEqual({ email: 'owner@example.sa', password: 'the-password' })
  })

  it('asks the server for the longer-lived session when the box is ticked', async () => {
    const body = await signIn(true)
    expect(body.rememberMe).toBe(true)
    expect(body.email).toBe('owner@example.sa')
  })
})

