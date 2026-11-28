import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import { PreferencesProvider } from '@/providers/PreferencesProvider'

/** The sign-in ticket's two exchanges, against the live transport: `POST
 *  /auth/login` answering a ticket instead of tokens (`MfaChallenge`,
 *  `server/src/auth/service.ts`), and `POST /auth/2fa/verify` redeeming it
 *  (`server/src/auth/factor-routes.ts`).
 *
 *  A ticket is not a session. The provider used to read every 200 as a token
 *  pair, so an account with an enrolled authenticator was "signed in" with no
 *  tokens at all. These pin what each answer leaves behind: the ticket handed
 *  back with nothing adopted, the session adopted on redemption, and a refused
 *  code changing nothing.
 *
 *  `LIVE` is computed at module load from `API_URL`, so the repository module
 *  is substituted before SessionProvider is imported (the login-live pattern). */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
}))

const { SessionProvider, useSession } = await import('@/providers/SessionProvider')

const TICKET = 'ticket-signed-by-the-password-step'
const LOGIN_URL = 'https://api.test/auth/login'
const VERIFY_URL = 'https://api.test/auth/2fa/verify'
const REFRESH_KEY = 'salis-refresh'

const fetchMock = vi.fn()

type Session = ReturnType<typeof useSession>
let session: Session

function Probe() {
  session = useSession()
  return <span data-testid="status">{session.status}</span>
}

function mount() {
  return render(
    <PreferencesProvider>
      <SessionProvider>
        <Probe />
      </SessionProvider>
    </PreferencesProvider>,
  )
}

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status })
}

/** What `POST /auth/2fa/verify` answers: the same token pair as password
 *  sign-in (`tokensReply`, `server/src/auth/factor-routes.ts`). */
function tokenPair(mustChangePassword = false) {
  return {
    accessToken: 'access-token',
    refreshToken: 'refresh-token',
    expiresIn: 900,
    tokenType: 'Bearer',
    user: {
      id: '01USER001',
      email: 'owner@salisauto.sa',
      name: 'Khalid Al-Amri',
      role: 'owner',
      baseRole: 'owner',
      orgId: 'org1',
      branchId: 'branch1',
      mustChangePassword,
    },
  }
}

const callsTo = (url: string) => fetchMock.mock.calls.filter(([called]) => called === url)
const bodyOf = (call: unknown[]) => JSON.parse(String((call[1] as RequestInit).body)) as unknown

beforeEach(() => {
  fetchMock.mockReset()
  /* The default for any call a test does not answer itself — the `/auth/me`
   * the session makes once it is authenticated. */
  fetchMock.mockResolvedValue(jsonResponse(200, { user: null, entitlements: null }))
  vi.stubGlobal('fetch', fetchMock)
  window.localStorage.clear()
  window.localStorage.setItem('salis-lang', 'en')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the password step', () => {
  it('hands back the ticket and adopts nothing when a second factor is owed', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, { mfaRequired: true, mfaToken: TICKET, methods: ['totp', 'recovery_code'] }),
    )
    mount()
    let result!: Awaited<ReturnType<Session['signInWithPassword']>>
    await act(async () => {
      result = await session.signInWithPassword('owner@salisauto.sa', 'the-password')
    })

    expect(result).toEqual({ ok: true, mfaRequired: true, mfaToken: TICKET })
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'))
    expect(window.localStorage.getItem(REFRESH_KEY)).toBeNull()
    expect(callsTo(VERIFY_URL)).toHaveLength(0)
  })

  it('still opens the session when no factor is owed', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, tokenPair()))
    mount()
    let result!: Awaited<ReturnType<Session['signInWithPassword']>>
    await act(async () => {
      result = await session.signInWithPassword('owner@salisauto.sa', 'the-password')
    })

    expect(result).toEqual({ ok: true, role: 'owner', mustChangePassword: false })
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'))
    expect(window.localStorage.getItem(REFRESH_KEY)).toBe('refresh-token')
  })
})

describe('redeeming the ticket', () => {
  it('posts the ticket and the code together, and adopts the session it answers', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, tokenPair()))
    mount()
    let result!: Awaited<ReturnType<Session['verifySecondFactor']>>
    await act(async () => {
      result = await session.verifySecondFactor(TICKET, '123456')
    })

    expect(result).toEqual({ ok: true, role: 'owner', mustChangePassword: false })
    const [call] = callsTo(VERIFY_URL)
    expect(call).toBeDefined()
    const init = call[1] as RequestInit
    expect(bodyOf(call)).toEqual({ mfaToken: TICKET, code: '123456' })
    expect(init.method).toBe('POST')
    expect(init.credentials).toBe('include')
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'))
    expect(window.localStorage.getItem(REFRESH_KEY)).toBe('refresh-token')
    /* Redemption is its own route: the password is long gone and is not asked for again. */
    expect(callsTo(LOGIN_URL)).toHaveLength(0)
  })

  it('reports a forced password change from the redeemed session', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, tokenPair(true)))
    mount()
    let result!: Awaited<ReturnType<Session['verifySecondFactor']>>
    await act(async () => {
      result = await session.verifySecondFactor(TICKET, '123456')
    })

    expect(result).toEqual({ ok: true, role: 'owner', mustChangePassword: true })
  })

  it('a wrong code changes nothing', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(401, { error: { code: 'unauthenticated', message: 'That code is not correct.' } }),
    )
    mount()
    let result!: Awaited<ReturnType<Session['verifySecondFactor']>>
    await act(async () => {
      result = await session.verifySecondFactor(TICKET, '000000')
    })

    expect(result).toEqual({ ok: false, message: 'That code is not correct.', code: 'unauthenticated' })
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'))
    expect(window.localStorage.getItem(REFRESH_KEY)).toBeNull()
    expect(window.localStorage.getItem('salis-refresh-mode')).toBeNull()
  })

  it('says an unreachable server as `network`, with no retry-after invented', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    mount()
    let result!: Awaited<ReturnType<Session['verifySecondFactor']>>
    await act(async () => {
      result = await session.verifySecondFactor(TICKET, '123456')
    })

    expect(result).toEqual({
      ok: false,
      message: 'The server could not be reached.',
      code: 'network',
    })
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('anonymous'))
  })
})
