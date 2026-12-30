import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useNavigate } from 'react-router'
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useSession } from '@/providers/SessionProvider'
import { RequireAccess } from '@/routes/RequireAccess'
import { renderWithProviders } from './helpers/render'

/** The logout confirmation, on a live session.
 *
 *  The screen asks before it ends a session, so the two answers have to be
 *  told apart: cancelling must leave the reader exactly as they were — no
 *  sign-out request, still signed in — and confirming must end the session the
 *  way the product supports ending one (the server's own `POST /auth/logout`,
 *  then the local session cleared) and leave the reader at the sign-in page.
 *  A protected route opened afterwards has to be refused, or "signed out"
 *  would only mean "the toolbar says so". */

vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
}))

const { LogoutConfirmation } = await import('@/screens/auth/StatusScreens')

const fetchMock = vi.fn()
const REFRESH_KEY = 'salis-refresh'

const TOKENS = {
  accessToken: 'access-token-1',
  refreshToken: 'refresh-token-1',
  expiresIn: 900,
  user: {
    id: '01USER001',
    email: 'owner@salisauto.sa',
    name: 'Owner',
    role: 'owner',
    baseRole: 'owner',
    orgId: 'org1',
    branchId: 'branch1',
  },
}

/** What the session is, on the page, so "signed in" and "signed out" are
 *  observed rather than inferred from a toolbar. */
function SessionProbe() {
  const { signedIn, status } = useSession()
  return (
    <p data-testid="session">
      signedIn:{String(signedIn)} status:{status}
    </p>
  )
}

/** Opens a protected route, so the guard can be asked what it does. */
function OpenDashboard() {
  const navigate = useNavigate()
  return (
    <button type="button" onClick={() => navigate('/dashboard')}>
      Open dashboard
    </button>
  )
}

/** A record the signed-in session fetched and cached. */
const cachedReads = vi.fn()
function CachedRecord() {
  const { data } = useQuery({
    queryKey: ['organization'],
    /* The app's own lifetimes (App.tsx's staleTime, react-query's default
     * gcTime) rather than the harness's gcTime: 0, so an unmounted read stays
     * cached the way it does on a real device. */
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    queryFn: async () => {
      cachedReads()
      return 'Salis Garage'
    },
  })
  return <p data-testid="cached">{data ?? 'loading'}</p>
}

/** Mounts and unmounts the record the way a protected screen comes and goes
 *  around a sign-out, and hands the test the query client it reads from. */
let probedClient: QueryClient | null = null
function CachedRecordToggle() {
  probedClient = useQueryClient()
  const [shown, setShown] = useState(true)
  return (
    <>
      <button type="button" onClick={() => setShown((v) => !v)}>
        Toggle record
      </button>
      {shown && <CachedRecord />}
    </>
  )
}

function mount() {
  /* Seeded before the tree mounts: the provider reads the stored refresh
   * token when it starts, and that is what opens the session. */
  window.localStorage.setItem(REFRESH_KEY, 'stored-refresh-token')
  return renderWithProviders(
    <>
    <Routes>
      <Route path="/logout-confirmation" element={<LogoutConfirmation />} />
      <Route
        path="/dashboard"
        element={
          <RequireAccess screen="Dashboard" shell={null}>
            <h1>Dashboard landed</h1>
          </RequireAccess>
        }
      />
      <Route path="/login" element={<h1>Sign in landed</h1>} />
    </Routes>
    <Probes />
    </>,
    { route: '/logout-confirmation' }
  )
}

/** The probes, shown whatever route the reader is on. */
function Probes() {
  return (
    <>
      <SessionProbe />
      <OpenDashboard />
    </>
  )
}

function logoutCalls() {
  return fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/logout'))
}

beforeEach(() => {
  fetchMock.mockReset()
  cachedReads.mockReset()
  fetchMock.mockImplementation(async (url: string) => {
    const path = String(url)
    if (path.endsWith('/auth/refresh')) {
      return new Response(JSON.stringify(TOKENS), { status: 200 })
    }
    if (path.endsWith('/auth/logout')) {
      return new Response('', { status: 204 })
    }
    if (path.endsWith('/auth/me')) {
      return new Response(JSON.stringify({ user: null, entitlements: null }), { status: 200 })
    }
    if (path.endsWith('/feature-flags')) {
      return new Response(JSON.stringify({ flags: {} }), { status: 200 })
    }
    return new Response('{}', { status: 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('LogoutConfirmation', () => {
  it('asks the reader before it ends the session', async () => {
    mount()
    expect(screen.getByRole('heading', { name: 'Confirm Logout' })).toBeInTheDocument()
    expect(screen.getByText('Are you sure you want to log out?')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Logout' })).toBeInTheDocument()
  })

  it('keeps the session when the reader cancels, and spends no sign-out request', async () => {
    const user = userEvent.setup()
    mount()
    await waitFor(() =>
      expect(screen.getByTestId('session')).toHaveTextContent('signedIn:true status:authenticated')
    )

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    /* No sign-out request went out, and the session is still the one it was. */
    expect(logoutCalls()).toHaveLength(0)
    expect(screen.getByTestId('session')).toHaveTextContent('signedIn:true status:authenticated')
    /* Still on the confirmation: cancelling did not go anywhere either. */
    expect(screen.getByRole('heading', { name: 'Confirm Logout' })).toBeInTheDocument()
  })

  it('signs the reader out when they confirm, and leaves them at the sign-in page', async () => {
    const user = userEvent.setup()
    mount()
    await waitFor(() =>
      expect(screen.getByTestId('session')).toHaveTextContent('signedIn:true status:authenticated')
    )

    await user.click(screen.getByRole('button', { name: 'Logout' }))

    await waitFor(() => expect(logoutCalls()).toHaveLength(1))
    expect(await screen.findByText('Sign in landed')).toBeInTheDocument()
    expect(screen.getByTestId('session')).toHaveTextContent('signedIn:false status:anonymous')
    /* The stored session is gone, not merely hidden. */
    expect(window.localStorage.getItem(REFRESH_KEY)).toBeNull()
  })

  it('refuses a protected route once the reader has signed out', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem(REFRESH_KEY, 'stored-refresh-token')
    renderWithProviders(
      <>
        <Routes>
          <Route path="/logout-confirmation" element={<LogoutConfirmation />} />
          <Route
            path="/dashboard"
            element={
              <RequireAccess screen="Dashboard" shell={null}>
                <h1>Dashboard landed</h1>
              </RequireAccess>
            }
          />
          <Route path="/login" element={<h1>Sign in landed</h1>} />
        </Routes>
        <Probes />
      </>,
      { route: '/logout-confirmation' }
    )
    await waitFor(() =>
      expect(screen.getByTestId('session')).toHaveTextContent('signedIn:true status:authenticated')
    )

    await user.click(screen.getByRole('button', { name: 'Logout' }))
    expect(await screen.findByText('Sign in landed')).toBeInTheDocument()

    /* The route the reader used to have is refused now that the session is
     * gone: they land back on the sign-in page, not on the dashboard. */
    await user.click(screen.getByRole('button', { name: 'Open dashboard' }))
    expect(screen.queryByText('Dashboard landed')).toBeNull()
    expect(screen.getByText('Sign in landed')).toBeInTheDocument()
  })

  it('drops the signed-in session’s cached records when it signs out', async () => {
    /* The query cache lives above the session provider (App.tsx), so it
     * outlives the session. `clearSession` empties it: the next account to
     * sign in on the same device must not be served the previous account's
     * rows from cache. */
    const user = userEvent.setup()
    window.localStorage.setItem(REFRESH_KEY, 'stored-refresh-token')
    renderWithProviders(
      <>
        <Routes>
          <Route path="/logout-confirmation" element={<LogoutConfirmation />} />
          <Route path="/login" element={<h1>Sign in landed</h1>} />
        </Routes>
        <Probes />
        <CachedRecordToggle />
      </>,
      { route: '/logout-confirmation' }
    )
    await waitFor(() =>
      expect(screen.getByTestId('session')).toHaveTextContent('signedIn:true status:authenticated')
    )
    await waitFor(() => expect(screen.getByTestId('cached')).toHaveTextContent('Salis Garage'))
    expect(cachedReads).toHaveBeenCalledTimes(1)

    /* The screen that read it goes away, as a protected screen does. */
    await user.click(screen.getByRole('button', { name: 'Toggle record' }))
    expect(probedClient?.getQueryData(['organization'])).toBe('Salis Garage')

    await user.click(screen.getByRole('button', { name: 'Logout' }))
    expect(await screen.findByText('Sign in landed')).toBeInTheDocument()

    /* Nothing the signed-in session fetched is left in the cache... */
    expect(probedClient?.getQueryData(['organization'])).toBeUndefined()

    /* ...so a screen mounted afterwards has to ask the server again rather
     * than being answered from the previous session's rows. */
    await user.click(screen.getByRole('button', { name: 'Toggle record' }))
    await waitFor(() => expect(cachedReads).toHaveBeenCalledTimes(2))
  })
})
