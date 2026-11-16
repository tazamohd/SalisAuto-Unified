import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import { PreferencesProvider } from '@/providers/PreferencesProvider'

/** A device handed from one account to another (M1).
 *
 *  The session's effective grants — the permission row the server resolves for
 *  *this account* from the tenant's matrix — are cached in the provider and
 *  re-read when the session changes.
 *
 *  They were re-read when the **role** changed, and on nothing else. Two
 *  people in one workshop can hold the same role, and the role is the same
 *  string for both, so signing in as the second one left the first one's
 *  grants, flags and impersonation banner on screen: the role was unchanged,
 *  so nothing refetched, and the device showed the first account's authority
 *  to the second account.
 *
 *  The account is a dependency of the session, not only the role. `user.id` is
 *  what names the account and it changes on every switch.
 *
 *  `LIVE` is computed at module load from `API_URL`, so the repository module
 *  is substituted before SessionProvider is imported (the session-refresh
 *  pattern). */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
  isLive: true,
}))

const { SessionProvider, useSession } = await import('@/providers/SessionProvider')

const API = 'https://api.test'

/** Two accounts, one role. The role is deliberately the same: that is the
 *  case the session used to miss. */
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

/** The first account may delete a customer; the second may not. The server
 *  resolves this per account from the tenant's matrix, and hands the row back
 *  on `GET /auth/me`. */
function grantsFor(accountId: string): Record<string, string> {
  return accountId === ACCOUNT_A.id ? { customers: 'vxd' } : { customers: 'vx' }
}

beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    const href = String(url)
    if (href === `${API}/auth/login`) {
      const body = JSON.parse(String(init?.body ?? '{}')) as { email?: string }
      const account = body.email === ACCOUNT_B.email ? ACCOUNT_B : ACCOUNT_A
      const token = account === ACCOUNT_A ? 'access-a' : 'access-b'
      return jsonResponse(200, {
        accessToken: token,
        refreshToken: `refresh-${token}`,
        expiresIn: 900,
        tokenType: 'Bearer',
        user: account,
      })
    }
    if (href === `${API}/auth/me`) {
      const presented = new Headers(init?.headers).get('authorization') ?? ''
      const accountId = presented === 'Bearer access-b' ? ACCOUNT_B.id : ACCOUNT_A.id
      const account = accountId === ACCOUNT_B.id ? ACCOUNT_B : ACCOUNT_A
      return jsonResponse(200, {
        user: account,
        entitlements: { modules: grantsFor(account.id) },
        /* The first account is being acted for by platform support; the second
         * is not. The banner belongs to the account it described. */
        impersonation:
          account.id === ACCOUNT_A.id
            ? {
                id: '01JIMPERSONATION000000001',
                actorEmail: 'support@salisauto.sa',
                actorName: 'Platform Support',
                reason: 'Support request 4471',
                expiresAt: '2026-11-14T18:00:00.000Z',
              }
            : null,
      })
    }
    if (href === `${API}/auth/refresh`) {
      return jsonResponse(401, { error: { code: 'unauthenticated', message: 'no session' } })
    }
    return jsonResponse(200, {})
  })
  vi.stubGlobal('fetch', fetchMock)
  window.localStorage.clear()
  window.localStorage.setItem('salis-lang', 'en')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

type Session = ReturnType<typeof useSession>
let captured: Session | null = null

function Probe() {
  const session = useSession()
  captured = session
  return (
    <>
      <span data-testid="status">{session.status}</span>
      <span data-testid="account">{session.user?.id ?? ''}</span>
      <span data-testid="can-delete">{String(session.can('customers', 'd'))}</span>
    </>
  )
}

function renderSession() {
  render(
    <PreferencesProvider>
      <SessionProvider>
        <Probe />
      </SessionProvider>
    </PreferencesProvider>,
  )
}

describe('an account switch replaces the session data, same role or not', () => {
  it('does not leave the first account’s grants on the screen for the second', async () => {
    renderSession()

    await act(async () => {
      await captured!.signInWithPassword(ACCOUNT_A.email, 'password')
    })
    await waitFor(() => expect(screen.getByTestId('account').textContent).toBe(ACCOUNT_A.id))
    await waitFor(() => expect(screen.getByTestId('can-delete').textContent).toBe('true'))

    /* Same role, different account: the one thing that changed is the
     * account. */
    await act(async () => {
      await captured!.signInWithPassword(ACCOUNT_B.email, 'password')
    })
    await waitFor(() => expect(screen.getByTestId('account').textContent).toBe(ACCOUNT_B.id))

    /* The second account's own row is the authority now. The first one's is
     * gone — it was never the second account's to hold. */
    await waitFor(() => expect(screen.getByTestId('can-delete').textContent).toBe('false'))
  })

  it('re-reads the grants for the new account rather than keeping the old ones', async () => {
    renderSession()

    await act(async () => {
      await captured!.signInWithPassword(ACCOUNT_A.email, 'password')
    })
    await waitFor(() => expect(screen.getByTestId('can-delete').textContent).toBe('true'))

    await act(async () => {
      await captured!.signInWithPassword(ACCOUNT_B.email, 'password')
    })
    await waitFor(() => expect(screen.getByTestId('can-delete').textContent).toBe('false'))

    /* Two reads: one for each account. The second account's row is asked for
     * with its own token, so the answer cannot be the first account's. */
    const meCalls = fetchMock.mock.calls.filter(([url]) => url === `${API}/auth/me`)
    expect(meCalls.length).toBeGreaterThanOrEqual(2)
    const presented = meCalls.map(
      ([, init]) => new Headers((init as RequestInit).headers).get('authorization'),
    )
    expect(presented).toContain('Bearer access-a')
    expect(presented).toContain('Bearer access-b')
  })

  it('keeps the impersonation banner from outliving the account it described', async () => {
    renderSession()

    await act(async () => {
      await captured!.signInWithPassword(ACCOUNT_A.email, 'password')
    })
    await waitFor(() => expect(captured!.impersonation).not.toBeNull())

    await act(async () => {
      await captured!.signInWithPassword(ACCOUNT_B.email, 'password')
    })
    await waitFor(() => expect(screen.getByTestId('account').textContent).toBe(ACCOUNT_B.id))
    expect(captured!.impersonation).toBeNull()
  })
})
