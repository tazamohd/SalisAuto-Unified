import { StrictMode, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PreferencesProvider } from '@/providers/PreferencesProvider'

/** SessionProvider's refresh exchange: DEF-003 single-flight and the S4-T9
 *  cookie transport.
 *
 *  DEF-003: every full page load spends the rotating refresh token on mount.
 *  StrictMode's double effect, a second caller in the same tab, or a second
 *  tab doing the same must join or wait for one exchange — never present the
 *  same token twice, which the server treats as theft outside its short grace
 *  window.
 *
 *  S4-T9: under the server's cookie transport the response carries no
 *  `refreshToken`. Nothing secret may then be written to storage, and the
 *  refresh and logout calls must carry the CSRF header and credentials.
 *
 *  `LIVE` is computed at module load from `API_URL`, so the repository module
 *  is substituted before SessionProvider is imported (the login-live pattern).
 */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
  isLive: true,
}))

const { SessionProvider, useSession } = await import('@/providers/SessionProvider')

const REFRESH_KEY = 'salis-refresh'
const MODE_KEY = 'salis-refresh-mode'
const REFRESH_URL = 'https://api.test/auth/refresh'

const fetchMock = vi.fn()

function user() {
  return {
    id: '01USER001',
    email: 'owner@salisauto.sa',
    name: 'Khalid Al-Amri',
    role: 'owner',
    baseRole: 'owner',
    orgId: 'org1',
    branchId: 'branch1',
  }
}

function pair(refreshToken?: string) {
  return {
    accessToken: 'access-token',
    ...(refreshToken ? { refreshToken } : {}),
    expiresIn: 900,
    tokenType: 'Bearer',
    user: user(),
  }
}

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status })
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => {
    resolve = r
  })
  return { promise, resolve }
}

function refreshCalls() {
  return fetchMock.mock.calls.filter(([url]) => url === REFRESH_URL)
}

type Session = ReturnType<typeof useSession>
let captured: Session[] = []

function Probe({ id }: { id: string }) {
  const session = useSession()
  captured.push(session)
  return <span data-testid={`status-${id}`}>{session.status}</span>
}

function Tab({ id }: { id: string }) {
  const [client] = useState(() => new QueryClient())
  return (
    <QueryClientProvider client={client}>
      <PreferencesProvider>
        <SessionProvider>
          <Probe id={id} />
        </SessionProvider>
      </PreferencesProvider>
    </QueryClientProvider>
  )
}

/** A FIFO mutex with the Web Locks call shape, shared by every "tab" in a
 *  test, so the cross-tab ordering can be observed in jsdom (which has no
 *  `navigator.locks`). */
function fakeLocks() {
  let tail: Promise<unknown> = Promise.resolve()
  const names: string[] = []
  return {
    names,
    request<T>(name: string, _options: unknown, callback: () => Promise<T>): Promise<T> {
      names.push(name)
      const run = tail.then(() => callback())
      tail = run.catch(() => undefined)
      return run
    },
  }
}

beforeEach(() => {
  fetchMock.mockReset()
  /* Default for any call a test does not queue a `…Once` response for — chiefly
   * the `GET /auth/me` the session now makes once authenticated to load the
   * role's effective grants. Per-test `mockResolvedValueOnce`/`mockImplementation`
   * still take precedence; this only keeps that trailing read from resolving to
   * `undefined`. The refresh assertions filter by URL, so it does not perturb them. */
  fetchMock.mockResolvedValue(jsonResponse(200, { user: null, entitlements: null }))
  vi.stubGlobal('fetch', fetchMock)
  window.localStorage.clear()
  window.localStorage.setItem('salis-lang', 'en')
  captured = []
})

afterEach(() => {
  vi.unstubAllGlobals()
  delete (navigator as unknown as { locks?: unknown }).locks
})

describe('DEF-003 — one refresh per page load', () => {
  it('StrictMode double effects make exactly one refresh call', async () => {
    window.localStorage.setItem(REFRESH_KEY, 'token-A')
    const response = deferred<Response>()
    fetchMock.mockReturnValueOnce(response.promise)

    render(
      <StrictMode>
        <Tab id="one" />
      </StrictMode>,
    )
    await waitFor(() => expect(refreshCalls()).toHaveLength(1))
    // Give any duplicate effect every chance to fire before the answer lands.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20))
    })
    expect(refreshCalls()).toHaveLength(1)

    await act(async () => {
      response.resolve(jsonResponse(200, pair('token-B')))
    })
    await waitFor(() => expect(screen.getByTestId('status-one').textContent).toBe('authenticated'))
    expect(window.localStorage.getItem(REFRESH_KEY)).toBe('token-B')
    expect(refreshCalls()).toHaveLength(1)
  })

  it('releases the single-flight slot: the expiry timer later refreshes with the new token', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      window.localStorage.setItem(REFRESH_KEY, 'token-A')
      fetchMock.mockImplementation(async (_url: string, init: RequestInit) => {
        const presented = (JSON.parse(String(init.body)) as { refreshToken?: string }).refreshToken
        // expiresIn 65 puts the renewal 5 s out (RENEW_MARGIN_SECONDS is 60).
        if (presented === 'token-A') return jsonResponse(200, { ...pair('token-B'), expiresIn: 65 })
        return jsonResponse(200, pair('token-C'))
      })
      render(
        <StrictMode>
          <Tab id="one" />
        </StrictMode>,
      )
      await waitFor(() => expect(screen.getByTestId('status-one').textContent).toBe('authenticated'))
      expect(refreshCalls()).toHaveLength(1)

      await act(async () => {
        await vi.advanceTimersByTimeAsync(6_000)
      })
      await waitFor(() => expect(refreshCalls()).toHaveLength(2))
      const presented = refreshCalls().map(
        ([, init]) => (JSON.parse(String((init as RequestInit).body)) as { refreshToken?: string }).refreshToken,
      )
      expect(presented).toEqual(['token-A', 'token-B'])
      await waitFor(() => expect(window.localStorage.getItem(REFRESH_KEY)).toBe('token-C'))
    } finally {
      vi.useRealTimers()
    }
  })

  it('serialises two tabs through the lock: the second presents the token the first stored', async () => {
    const locks = fakeLocks()
    Object.defineProperty(navigator, 'locks', { value: locks, configurable: true })
    window.localStorage.setItem(REFRESH_KEY, 'token-A')
    fetchMock.mockImplementation(async (_url: string, init: RequestInit) => {
      const presented = (JSON.parse(String(init.body)) as { refreshToken?: string }).refreshToken
      if (presented === 'token-A') return jsonResponse(200, pair('token-B'))
      if (presented === 'token-B') return jsonResponse(200, pair('token-C'))
      return jsonResponse(401, { error: { code: 'unauthenticated', message: 'already used' } })
    })

    render(
      <>
        <Tab id="one" />
        <Tab id="two" />
      </>,
    )
    await waitFor(() => expect(screen.getByTestId('status-one').textContent).toBe('authenticated'))
    await waitFor(() => expect(screen.getByTestId('status-two').textContent).toBe('authenticated'))

    const presented = refreshCalls().map(
      ([, init]) => (JSON.parse(String((init as RequestInit).body)) as { refreshToken?: string }).refreshToken,
    )
    expect(presented).toEqual(['token-A', 'token-B'])
    expect(locks.names.every((name) => name === 'salis-auth-refresh')).toBe(true)
    expect(window.localStorage.getItem(REFRESH_KEY)).toBe('token-C')
  })

  it('without Web Locks each tab still makes a single refresh', async () => {
    expect((navigator as unknown as { locks?: unknown }).locks).toBeUndefined()
    window.localStorage.setItem(REFRESH_KEY, 'token-A')
    fetchMock.mockImplementation(async () => jsonResponse(200, pair('token-B')))
    render(
      <StrictMode>
        <Tab id="one" />
      </StrictMode>,
    )
    await waitFor(() => expect(screen.getByTestId('status-one').textContent).toBe('authenticated'))
    expect(refreshCalls()).toHaveLength(1)
  })
})

describe('S4-T9 — cookie transport on the client', () => {
  it('a response without refreshToken stores no token, only the cookie hint', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, pair()))
    render(<Tab id="one" />)
    // No stored token and no hint: mount does not refresh.
    expect(refreshCalls()).toHaveLength(0)
    const session = captured[captured.length - 1]!
    await act(async () => {
      const result = await session.signInWithPassword('owner@salisauto.sa', 'pw')
      expect(result.ok).toBe(true)
    })
    expect(window.localStorage.getItem(REFRESH_KEY)).toBeNull()
    expect(window.localStorage.getItem(MODE_KEY)).toBe('cookie')
  })

  it('on reload, refreshes with an empty body, the CSRF header and credentials', async () => {
    window.localStorage.setItem(MODE_KEY, 'cookie')
    fetchMock.mockResolvedValueOnce(jsonResponse(200, pair()))
    render(<Tab id="one" />)
    await waitFor(() => expect(screen.getByTestId('status-one').textContent).toBe('authenticated'))
    expect(refreshCalls()).toHaveLength(1)
    const init = refreshCalls()[0]![1] as RequestInit
    expect(init.body).toBe('{}')
    expect(init.credentials).toBe('include')
    expect(new Headers(init.headers).get('x-salis-csrf')).toBe('1')
    expect(window.localStorage.getItem(REFRESH_KEY)).toBeNull()
  })

  it('moves a body-mode token into the cookie: sent once, then deleted', async () => {
    window.localStorage.setItem(REFRESH_KEY, 'legacy-token')
    fetchMock.mockResolvedValueOnce(jsonResponse(200, pair()))
    render(<Tab id="one" />)
    await waitFor(() => expect(screen.getByTestId('status-one').textContent).toBe('authenticated'))
    const init = refreshCalls()[0]![1] as RequestInit
    expect(init.body).toBe(JSON.stringify({ refreshToken: 'legacy-token' }))
    expect(window.localStorage.getItem(REFRESH_KEY)).toBeNull()
    expect(window.localStorage.getItem(MODE_KEY)).toBe('cookie')
  })

  it('body transport stores the token exactly as before', async () => {
    window.localStorage.setItem(REFRESH_KEY, 'token-A')
    fetchMock.mockResolvedValueOnce(jsonResponse(200, pair('token-B')))
    render(<Tab id="one" />)
    await waitFor(() => expect(screen.getByTestId('status-one').textContent).toBe('authenticated'))
    expect(window.localStorage.getItem(REFRESH_KEY)).toBe('token-B')
    expect(window.localStorage.getItem(MODE_KEY)).toBeNull()
  })

  it('signOut under cookie transport POSTs /logout with the header and clears both keys', async () => {
    window.localStorage.setItem(MODE_KEY, 'cookie')
    fetchMock.mockResolvedValueOnce(jsonResponse(200, pair()))
    render(<Tab id="one" />)
    await waitFor(() => expect(screen.getByTestId('status-one').textContent).toBe('authenticated'))

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }))
    await act(async () => {
      captured[captured.length - 1]!.signOut()
    })
    const logout = fetchMock.mock.calls.find(([url]) => url === 'https://api.test/auth/logout')
    expect(logout).toBeDefined()
    const init = logout![1] as RequestInit
    expect(init.body).toBe('{}')
    expect(init.credentials).toBe('include')
    expect(new Headers(init.headers).get('x-salis-csrf')).toBe('1')
    expect(window.localStorage.getItem(MODE_KEY)).toBeNull()
    expect(window.localStorage.getItem(REFRESH_KEY)).toBeNull()
    expect(screen.getByTestId('status-one').textContent).toBe('anonymous')
  })
})
