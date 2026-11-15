import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PreferencesProvider } from '@/providers/PreferencesProvider'

/** Session identity is a cache and authorization boundary, even when the role
 * does not change. The repository is made live before loading the provider. */
vi.mock('@/data/repository', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/data/repository')>()),
  API_URL: 'https://api.test',
  isLive: true,
}))

const { SessionProvider, useSession } = await import('@/providers/SessionProvider')

type Session = ReturnType<typeof useSession>
const PRIVATE_QUERY = ['invoices', 'private-account-a'] as const
const fetchMock = vi.fn()
let captured: Session[] = []

function account(id: string, orgId = 'org-a') {
  return {
    id,
    email: `${id}@salisauto.sa`,
    name: id,
    role: 'owner' as const,
    baseRole: 'owner' as const,
    orgId,
    branchId: 'branch-a',
  }
}

function tokens(id: string, accessToken: string, orgId?: string) {
  return {
    accessToken,
    refreshToken: `refresh-${accessToken}`,
    expiresIn: 900,
    user: account(id, orgId),
  }
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status })
}

function current(): Session {
  const session = captured[captured.length - 1]
  if (!session) throw new Error('Session probe has not rendered')
  return session
}

function Probe() {
  const session = useSession()
  captured.push(session)
  return (
    <output data-testid="session-state">
      {JSON.stringify({
        status: session.status,
        userId: session.user?.id ?? null,
        invoices: session.can('invoices', 'v'),
        aiOff: session.featureOff('AIAssistant'),
        impersonationId: session.impersonation?.id ?? null,
      })}
    </output>
  )
}

function renderTab(client: QueryClient) {
  return render(
    <QueryClientProvider client={client}>
      <PreferencesProvider>
        <SessionProvider>
          <Probe />
        </SessionProvider>
      </PreferencesProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  captured = []
  window.localStorage.clear()
  window.localStorage.setItem('salis-lang', 'en')
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('session-scoped React Query and authorization state', () => {
  it('clears account A on logout and keeps it cleared when account B refetches fail', async () => {
    fetchMock.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === 'https://api.test/auth/login') {
        const email = (JSON.parse(String(init?.body)) as { email: string }).email
        return json(200, tokens(email.startsWith('b@') ? 'user-b' : 'user-a', email.startsWith('b@') ? 'token-b' : 'token-a'))
      }
      if (url === 'https://api.test/auth/logout') return new Response(null, { status: 204 })
      const token = new Headers(init?.headers).get('authorization')
      if (url === 'https://api.test/auth/me') {
        if (token === 'Bearer token-a') {
          return json(200, {
            entitlements: { modules: { invoices: '' } },
            impersonation: {
              id: 'imp-A',
              actorEmail: 'support@salisauto.sa',
              actorName: 'Support',
              reason: 'Audit',
              expiresAt: '2026-11-14T23:00:00.000Z',
            },
          })
        }
        return json(503, { error: { message: 'Unavailable' } })
      }
      if (url === 'https://api.test/feature-flags') {
        return token === 'Bearer token-a'
          ? json(200, { flags: { aiChatbot: false } })
          : json(503, { error: { message: 'Unavailable' } })
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    const client = new QueryClient()
    renderTab(client)

    await act(async () => {
      expect((await current().signInWithPassword('a@salisauto.sa', 'pw')).ok).toBe(true)
    })
    await waitFor(() => {
      expect(current().user?.id).toBe('user-a')
      expect(current().can('invoices', 'v')).toBe(false)
      expect(current().featureOff('AIAssistant')).toBe(true)
      expect(current().impersonation?.id).toBe('imp-A')
    })
    client.setQueryData(PRIVATE_QUERY, { invoice: 'A-only' })
    expect(client.getQueryData(PRIVATE_QUERY)).toEqual({ invoice: 'A-only' })

    await act(async () => {
      current().signOut()
    })
    expect(client.getQueryData(PRIVATE_QUERY)).toBeUndefined()
    expect(current().impersonation).toBeNull()

    await act(async () => {
      expect((await current().signInWithPassword('b@salisauto.sa', 'pw')).ok).toBe(true)
    })
    await waitFor(() => expect(current().user?.id).toBe('user-b'))
    await waitFor(() => {
      const me = fetchMock.mock.calls.filter(([url]) => url === 'https://api.test/auth/me')
      const flags = fetchMock.mock.calls.filter(([url]) => url === 'https://api.test/feature-flags')
      expect(me.length).toBeGreaterThanOrEqual(2)
      expect(flags.length).toBeGreaterThanOrEqual(2)
    })
    expect(client.getQueryData(PRIVATE_QUERY)).toBeUndefined()
    expect(current().can('invoices', 'v')).toBe(true)
    expect(current().featureOff('AIAssistant')).toBe(false)
    expect(current().impersonation).toBeNull()
    expect(screen.getByTestId('session-state').textContent).toContain('"userId":"user-b"')
  })

  it('resets cached data and refreshes state for same-user impersonation adoption', async () => {
    fetchMock.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url === 'https://api.test/auth/login') return json(200, tokens('user-a', 'token-a'))
      const token = new Headers(init?.headers).get('authorization')
      if (url === 'https://api.test/auth/me') {
        return json(200, {
          entitlements: { modules: { invoices: token === 'Bearer token-imp' ? '' : 'v' } },
          impersonation: token === 'Bearer token-imp'
            ? {
                id: 'imp-new',
                actorEmail: 'support@salisauto.sa',
                actorName: 'Support',
                reason: 'Audit',
                expiresAt: '2026-11-14T23:00:00.000Z',
              }
            : null,
        })
      }
      if (url === 'https://api.test/feature-flags') {
        return json(200, { flags: { aiChatbot: token !== 'Bearer token-imp' } })
      }
      throw new Error(`Unexpected request: ${url}`)
    })
    const client = new QueryClient()
    renderTab(client)
    await act(async () => {
      await current().signInWithPassword('a@salisauto.sa', 'pw')
    })
    await waitFor(() => expect(current().impersonation).toBeNull())
    client.setQueryData(PRIVATE_QUERY, { invoice: 'before-impersonation' })

    await act(async () => {
      current().adoptImpersonation(tokens('user-a', 'token-imp'))
    })
    expect(client.getQueryData(PRIVATE_QUERY)).toBeUndefined()
    await waitFor(() => {
      expect(current().impersonation?.id).toBe('imp-new')
      expect(current().can('invoices', 'v')).toBe(false)
      expect(current().featureOff('AIAssistant')).toBe(true)
    })
  })
})
