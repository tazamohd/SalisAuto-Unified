import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, waitFor } from '@testing-library/react'
import { PreferencesProvider } from '@/providers/PreferencesProvider'

/** SessionProvider's second factor. `POST /auth/login` answers 200 with no
 *  tokens when the account has an authenticator enrolled
 *  (`server/src/auth/routes.ts`): the provider must not adopt that body as a
 *  session, and must hand the ticket back so the code prompt can redeem it at
 *  `POST /auth/2fa/verify` for the real token pair.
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

const fetchMock = vi.fn()

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status })
}

type Session = ReturnType<typeof useSession>
let latest: Session | null = null

function Probe() {
  latest = useSession()
  return null
}

function mount() {
  render(
    <PreferencesProvider>
      <SessionProvider>
        <Probe />
      </SessionProvider>
    </PreferencesProvider>,
  )
}

function callsTo(url: string) {
  return fetchMock.mock.calls.filter(([called]) => called === url)
}

beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockResolvedValue(jsonResponse(200, { user: null, entitlements: null }))
  vi.stubGlobal('fetch', fetchMock)
  window.localStorage.clear()
  window.localStorage.setItem('salis-lang', 'en')
  latest = null
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('second factor', () => {
  it('hands back the login ticket and opens no session', async () => {
    mount()
    await waitFor(() => expect(latest?.status).toBe('anonymous'))
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, { mfaRequired: true, mfaToken: 'five-minute-ticket', methods: ['totp', 'recovery_code'] }),
    )

    let result: Awaited<ReturnType<Session['signInWithPassword']>> | undefined
    await act(async () => {
      result = await latest!.signInWithPassword('owner@salisauto.sa', 'correct horse')
    })

    expect(result).toEqual(expect.objectContaining({ ok: false, code: 'mfa_required', mfaToken: 'five-minute-ticket' }))
    expect(latest?.status).toBe('anonymous')
    expect(window.localStorage.getItem('salis-refresh')).toBeNull()
  })

  it('redeems the ticket and the code at /auth/2fa/verify and adopts the session', async () => {
    mount()
    await waitFor(() => expect(latest?.status).toBe('anonymous'))
    fetchMock.mockResolvedValueOnce(
      jsonResponse(200, {
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        expiresIn: 900,
        tokenType: 'Bearer',
        user: { id: '01USER001', email: 'owner@salisauto.sa', name: 'Owner', role: 'owner', orgId: 'org1', branchId: null },
      }),
    )

    let result: Awaited<ReturnType<Session['verifySecondFactor']>> | undefined
    await act(async () => {
      result = await latest!.verifySecondFactor('five-minute-ticket', '123456')
    })

    const [call] = callsTo('https://api.test/auth/2fa/verify')
    expect(call).toBeDefined()
    expect(JSON.parse(String((call![1] as RequestInit).body))).toEqual({ mfaToken: 'five-minute-ticket', code: '123456' })
    expect(result).toEqual({ ok: true, role: 'owner', mustChangePassword: false })
    expect(latest?.status).toBe('authenticated')
  })

  it("passes the route's refusal through without opening a session", async () => {
    mount()
    await waitFor(() => expect(latest?.status).toBe('anonymous'))
    fetchMock.mockResolvedValueOnce(
      jsonResponse(401, { error: { code: 'unauthenticated', message: 'That code is not correct.' } }),
    )

    let result: Awaited<ReturnType<Session['verifySecondFactor']>> | undefined
    await act(async () => {
      result = await latest!.verifySecondFactor('five-minute-ticket', '000000')
    })

    expect(result).toEqual(expect.objectContaining({ ok: false, code: 'unauthenticated' }))
    expect(latest?.status).toBe('anonymous')
  })
})
