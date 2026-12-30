import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { PreferencesProvider } from '@/providers/PreferencesProvider'
import { STORAGE_KEYS } from '@/lib/storage'

/** One tab, two accounts, and the query cache between them (W2).
 *
 *  The query client lives above the session provider and outlives any one
 *  session, so the rows it holds are the previous account's until something
 *  clears them. `clearSession` clears the whole cache on every way a session
 *  ends, which is what this file pins — with the awkward middle case the
 *  clear exists for:
 *
 *  1. account A signs in and its rows are cached;
 *  2. A signs out — the cache is emptied, not restamped: checked on the
 *     cache itself, since no screen is mounted to show it;
 *  3. B signs in **and B's first read is still on its way**: nothing of B's
 *     exists yet, and what is on screen must not be A's rows standing in as
 *     if they were B's. That is the instant a surviving cache fills with the
 *     previous account's data, so the read is held open until it has been
 *     inspected;
 *  4. the held read then fails: the screen shows the failure, still never
 *     A's rows;
 *  5. the retry succeeds and B's rows — only B's — are on screen.
 *
 *  The client is real, with `gcTime: Infinity`, so a row that survived the
 *  clear would stay findable for the rest of the test: leakage cannot hide
 *  behind garbage collection. `LIVE` and `API_URL` are substituted before
 *  the session provider loads (the session-refresh pattern). */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
  isLive: true,
}))

const { SessionProvider, useSession } = await import('@/providers/SessionProvider')

const API = 'https://api.test'

const ACCOUNT_A = {
  id: '01USERAAAAAAAAAAAAAA1',
  email: 'first@salisauto.sa',
  name: 'First Account',
  role: 'owner',
  baseRole: 'owner',
  orgId: 'org1',
  branchId: 'branch1',
}
const ACCOUNT_B = {
  id: '01USERBBBBBBBBBBBBBBB2',
  email: 'second@salisauto.sa',
  name: 'Second Account',
  role: 'owner',
  baseRole: 'owner',
  orgId: 'org1',
  branchId: 'branch1',
}

const fetchMock = vi.fn()

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status })
}

/** The bearer the last successful login handed out — what a real screen's
 *  fetch would present for the signed-in account. */
let currentToken = ''

/** Set by a test to make the next `/vehicles` read fail once. */
let failNextVehicles = false

/** Set by a test to hold the next `/vehicles` read open until
 *  `releaseVehicles()`, so the screen can be inspected while the answer is
 *  still on its way. `vehiclesHeld` says whether a read is open. */
let holdNextVehicles = false
let vehiclesHeld = false
let releaseHeld: (() => void) | null = null

function releaseVehicles(): void {
  releaseHeld?.()
  releaseHeld = null
}

beforeEach(() => {
  currentToken = ''
  failNextVehicles = false
  holdNextVehicles = false
  vehiclesHeld = false
  releaseHeld = null
  fetchMock.mockReset()
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    const href = String(url)
    if (href === `${API}/auth/login`) {
      const body = JSON.parse(String(init?.body ?? '{}')) as { email?: string }
      const account = body.email === ACCOUNT_B.email ? ACCOUNT_B : ACCOUNT_A
      const token = account === ACCOUNT_A ? 'access-a' : 'access-b'
      currentToken = token
      return jsonResponse(200, {
        accessToken: token,
        refreshToken: `refresh-${token}`,
        expiresIn: 900,
        tokenType: 'Bearer',
        user: account,
      })
    }
    if (href === `${API}/auth/me`) {
      const accountId = currentToken === 'access-b' ? ACCOUNT_B.id : ACCOUNT_A.id
      return jsonResponse(200, {
        user: accountId === ACCOUNT_B.id ? ACCOUNT_B : ACCOUNT_A,
        entitlements: { modules: { customers: 'vx' } },
        impersonation: null,
      })
    }
    if (href === `${API}/vehicles`) {
      const fail = failNextVehicles
      failNextVehicles = false
      /* The answer is built when it is sent, not when it was requested: the
       * account is read off the bearer in force at that moment. */
      const answer = () =>
        fail
          ? jsonResponse(503, { error: { code: 'external_dependency_unavailable', message: 'down' } })
          : jsonResponse(200, {
              rows: [{ id: `01VEHICLE${currentToken === 'access-b' ? 'B' : 'A'}0000000000000001`, label: `Vehicle-${currentToken === 'access-b' ? 'B' : 'A'}` }],
              page: { number: 1, size: 25, total: 1, totalPages: 1, totalIsLowerBound: false },
            })
      if (holdNextVehicles) {
        holdNextVehicles = false
        vehiclesHeld = true
        return new Promise<Response>((resolve) => {
          releaseHeld = () => {
            vehiclesHeld = false
            resolve(answer())
          }
        })
      }
      return answer()
    }
    return jsonResponse(200, {})
  })
  vi.stubGlobal('fetch', fetchMock)
  window.localStorage.clear()
  window.localStorage.setItem('salis-lang', 'en')
})

afterEach(() => {
  releaseVehicles()
  vi.unstubAllGlobals()
})

type Session = ReturnType<typeof useSession>
let captured: Session | null = null
let queryClient: QueryClient

/** What the cache holds for the collection, inspected directly: the cache is
 *  the thing the session provider clears, and after a sign-out no screen is
 *  mounted to show what it still holds. */
const cachedVehicles = () => queryClient.getQueryData(['vehicles'])

/** Reads the collection the way a real screen does, through the query cache
 *  the session provider clears — and only while a session exists, the way
 *  `RequireAccess` unmounts every screen the moment it does not. */
function Probe() {
  const session = useSession()
  captured = session
  const authenticated = session.status === 'authenticated'
  return (
    <>
      <span data-testid="status">{session.status}</span>
      <span data-testid="account">{session.user?.id ?? ''}</span>
      <span data-testid="vehicles">{authenticated ? <VehiclesRead /> : ''}</span>
    </>
  )
}

function VehiclesRead() {
  const vehicles = useQuery({
    queryKey: ['vehicles'],
    queryFn: async () => {
      const res = await fetch(`${API}/vehicles`, { headers: { authorization: `Bearer ${currentToken}` } })
      if (!res.ok) throw new Error(`vehicles read failed: ${res.status}`)
      return (await res.json()) as { rows: Array<{ label: string }> }
    },
    retry: false,
  })
  return (
    <>
      {/* The value alone, apart from the retry button beside it. */}
      <span data-testid="vehicles-value">
        {vehicles.isError ? 'read-failed' : (vehicles.data?.rows.map((r) => r.label).join(',') ?? '')}
      </span>
      <button type="button" onClick={() => void vehicles.refetch()}>
        retry
      </button>
    </>
  )
}

function renderSession() {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  render(
    <QueryClientProvider client={queryClient}>
      <PreferencesProvider>
        <SessionProvider>
          <Probe />
        </SessionProvider>
      </PreferencesProvider>
    </QueryClientProvider>,
  )
}

describe('the query cache is the previous account’s until the session clears it', () => {
  it('shows the failure, not the first account’s rows, when the second account’s refetch fails', async () => {
    renderSession()

    /* A signs in; A's rows are cached and on screen. */
    await act(async () => {
      await captured!.signInWithPassword(ACCOUNT_A.email, 'password')
    })
    await waitFor(() => expect(screen.getByTestId('account').textContent).toBe(ACCOUNT_A.id))
    await waitFor(() => expect(screen.getByTestId('vehicles-value').textContent).toContain('Vehicle-A'))
    expect(cachedVehicles()).toBeDefined()

    /* A signs out. The cache empties here — before any next account exists —
     * and the reader is unmounted with the session, so this is asked of the
     * cache itself. Restamping A's rows instead of dropping them would keep
     * them for whoever signs in next. */
    await act(async () => {
      await captured!.signOut()
    })
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('anonymous'))
    expect(cachedVehicles()).toBeUndefined()

    /* B signs in, and B's first read is held on the way. */
    failNextVehicles = true
    holdNextVehicles = true
    await act(async () => {
      await captured!.signInWithPassword(ACCOUNT_B.email, 'password')
    })
    await waitFor(() => expect(screen.getByTestId('account').textContent).toBe(ACCOUNT_B.id))
    await waitFor(() => expect(vehiclesHeld).toBe(true))

    /* The instant that matters: nothing of B's exists yet. A cache that
     * kept A's rows hands them to B's screen right here — the previous
     * account's data, read under B's sign-in. */
    expect(cachedVehicles()).toBeUndefined()
    expect(screen.getByTestId('vehicles-value').textContent).toBe('')
    expect(screen.getByTestId('vehicles-value').textContent).not.toContain('Vehicle-A')

    /* The held read now fails: the honest screen is the failure, and the
     * rows it must not fall back on are A's. */
    await act(async () => {
      releaseVehicles()
    })
    await waitFor(() => expect(screen.getByTestId('vehicles-value').textContent).toContain('read-failed'))
    expect(screen.getByTestId('vehicles-value').textContent).not.toContain('Vehicle-A')

    /* The retry succeeds and B's rows — only B's — are on screen. */
    await act(async () => {
      fireEvent.click(screen.getByText('retry'))
    })
    await waitFor(() => expect(screen.getByTestId('vehicles-value').textContent).toContain('Vehicle-B'))
    expect(screen.getByTestId('vehicles-value').textContent).not.toContain('Vehicle-A')
  })

  it('does not carry the first account’s pending CR number to the next account', async () => {
    renderSession()
    await act(async () => {
      await captured!.signInWithPassword(ACCOUNT_A.email, 'password')
    })
    await waitFor(() => expect(screen.getByTestId('account').textContent).toBe(ACCOUNT_A.id))

    /* A signed up with a CR number and left before sending the registration. */
    window.sessionStorage.setItem(STORAGE_KEYS.pendingCrNumber, '1010123456')

    await act(async () => {
      await captured!.signOut()
    })
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('anonymous'))

    /* The tab is the same, the account is not: B's registration form must not
     * start with A's number. */
    expect(window.sessionStorage.getItem(STORAGE_KEYS.pendingCrNumber)).toBeNull()
  })
})
