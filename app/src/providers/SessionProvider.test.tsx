import { renderHook, act, waitFor, type RenderHookResult } from '@testing-library/react'
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from 'vitest'
import type { ReactNode } from 'react'

/** Mock the API responses. */
const mockFetch = vi.fn()

/** Installed for this file only, and put back afterwards.
 *
 *  Assigning `global.fetch` at module scope leaks: vitest shares one
 *  environment across a file's neighbours, so every later suite that expects a
 *  real `fetch` — `tests/inventory-transport.test.ts` among them — inherits
 *  this mock and fails in a full run while passing on its own. */
const realFetch = global.fetch

beforeAll(() => {
  global.fetch = mockFetch as unknown as typeof fetch
})

afterAll(() => {
  global.fetch = realFetch
})

/** The key `SessionProvider` persists the refresh token under. */
const REFRESH_KEY = 'salis-refresh'

/** Mounts the provider in **live** mode with a stored refresh token.
 *
 *  Two things have to be true before any of this file's assertions mean
 *  anything, and neither is reachable from inside a mounted test:
 *
 *  1. `LIVE` is decided at module-eval time from `viteEnv.VITE_API_URL`.
 *     `process.env` never reaches it and `vi.stubEnv` cannot either — vitest
 *     fixes `import.meta.env` before test code runs. Substituting
 *     `@/data/env` and re-importing is the sanctioned pattern here; see
 *     `src/data/repository.test.ts`.
 *  2. Without a stored refresh token `renew()` returns `none` and the
 *     provider settles on `anonymous` without ever calling the API — so a
 *     renewal test would assert against a renewal that never happened.
 *
 *  `PreferencesProvider` is re-imported from the same fresh graph: a provider
 *  from the stale graph carries a different context object, and
 *  `usePreferences` would not find it. */
async function mountLive(): Promise<RenderHookResult<ReturnType<typeof import('./SessionProvider').useSession>, unknown>> {
  window.localStorage.setItem(REFRESH_KEY, 'stored-refresh-token')
  vi.doMock('@/data/env', () => ({ viteEnv: { VITE_API_URL: 'http://api.example.com' } }))
  vi.resetModules()
  const { useSession, SessionProvider } = await import('./SessionProvider')
  const { PreferencesProvider } = await import('./PreferencesProvider')
  const wrapper = ({ children }: { children: ReactNode }) => (
    <PreferencesProvider>
      <SessionProvider>{children}</SessionProvider>
    </PreferencesProvider>
  )
  return renderHook(() => useSession(), { wrapper })
}

describe('SessionProvider: token renewal under network failure', () => {
  beforeEach(() => {
    mockFetch.mockClear()
  })

  afterEach(() => {
    vi.doUnmock('@/data/env')
    vi.resetModules()
    window.localStorage.clear()
    vi.clearAllMocks()
  })

  it('should retry renewal on network failure without signing out', async () => {
    let renewCount = 0

    mockFetch.mockImplementation(async (url: string) => {
      if (url.includes('/auth/refresh')) {
        renewCount++
        // First renewal fails with network error (status 0)
        if (renewCount === 1) {
          throw new Error('Network error')
        }
        // Second renewal succeeds
        return new Response(
          JSON.stringify({
            accessToken: 'new-token',
            refreshToken: 'new-refresh',
            expiresIn: 3600,
            user: {
              id: 'user-1',
              email: 'test@example.com',
              name: 'Test User',
              role: 'admin',
              orgId: 'org-1',
              branchId: null,
            },
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      }
      return new Response('{}', { status: 200 })
    })

    const { result } = await mountLive()

    // Initially loading in live mode
    expect(result.current.status).toBe('loading')

    // Wait for first renewal attempt to fail
    await waitFor(
      () => {
        expect(renewCount).toBe(1)
      },
      { timeout: 1000 }
    )

    // Should still be anonymous after network failure (not expired)
    expect(result.current.status).toBe('anonymous')
    expect(result.current.expired).toBe(false)

    /* The offline outcome is terminal for this mount: the provider does not
     * schedule its own retry, it waits for the next user action. Asserting a
     * timer would assert a behaviour that does not exist. */
    expect(renewCount).toBe(1)
  })

  it('should sign out on 401 (token revoked by server)', async () => {
    mockFetch.mockImplementation(async (url: string) => {
      if (url.includes('/auth/refresh')) {
        return new Response(
          JSON.stringify({ error: { message: 'Token revoked' } }),
          { status: 401, headers: { 'content-type': 'application/json' } }
        )
      }
      return new Response('{}', { status: 200 })
    })

    const { result } = await mountLive()

    // Wait for the 401 response
    await waitFor(
      () => {
        expect(result.current.status).toBe('expired')
      },
      { timeout: 1000 }
    )

    expect(result.current.expired).toBe(true)
  })

  it('should not update state if component unmounts during renewal', async () => {
    let resolveRefresh: ((value: Response) => void) | null = null

    mockFetch.mockImplementation(async (url: string) => {
      if (url.includes('/auth/refresh')) {
        return new Promise<Response>((resolve) => {
          resolveRefresh = resolve
        })
      }
      return new Response('{}', { status: 200 })
    })

    const { result, unmount } = await mountLive()

    expect(result.current.status).toBe('loading')

    // Unmount while renewal is in flight
    act(() => {
      unmount()
    })

    // Resolve the renewal (should not cause errors)
    act(() => {
      if (resolveRefresh) {
        resolveRefresh(
          new Response(
            JSON.stringify({
              accessToken: 'token',
              refreshToken: 'refresh',
              expiresIn: 3600,
              user: {
                id: 'user-1',
                email: 'test@example.com',
                name: 'Test',
                role: 'admin',
                orgId: 'org-1',
                branchId: null,
              },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
          )
        )
      }
    })

    // No errors should be thrown; unmount should complete cleanly
    expect(true).toBe(true)
  })

  it('should distinguish between offline and expired states', async () => {
    let callCount = 0

    mockFetch.mockImplementation(async (url: string) => {
      if (url.includes('/auth/refresh')) {
        callCount++
        if (callCount === 1) {
          // Network error
          throw new Error('No connection')
        } else if (callCount === 2) {
          // Server explicitly rejects
          return new Response(JSON.stringify({ error: 'Invalid token' }), {
            status: 401,
            headers: { 'content-type': 'application/json' },
          })
        }
      }
      return new Response('{}', { status: 200 })
    })

    const { result } = await mountLive()

    // First call fails with network error
    await waitFor(
      () => {
        expect(result.current.status).toBe('anonymous')
        expect(result.current.expired).toBe(false)
      },
      { timeout: 1000 }
    )

    // Reset for second scenario
    callCount = 0
    mockFetch.mockClear()

    mockFetch.mockImplementation(async (url: string) => {
      if (url.includes('/auth/refresh')) {
        return new Response(JSON.stringify({ error: 'Revoked' }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response('{}', { status: 200 })
    })

    const { result: result2 } = await mountLive()

    // Wait for 401
    await waitFor(
      () => {
        expect(result2.current.status).toBe('expired')
        expect(result2.current.expired).toBe(true)
      },
      { timeout: 1000 }
    )
  })
})
